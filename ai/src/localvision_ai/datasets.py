"""Inspect local YOLO detection datasets without trusting paths from data.yaml."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from hashlib import sha256
import json
from pathlib import Path

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


@dataclass(frozen=True)
class DatasetInfo:
    root: Path
    yaml: Path
    names: list[str]
    splits: dict[str, Path]
    image_counts: dict[str, int]
    annotation_counts: dict[str, int]
    duplicate_groups: list[list[str]]

    def model_dump_json(self, indent: int = 2) -> str:
        return json.dumps(asdict(self), default=str, ensure_ascii=False, indent=indent)


def class_names(raw: object) -> list[str]:
    if isinstance(raw, list):
        names = raw
    elif isinstance(raw, dict):
        indices = sorted(raw, key=lambda item: int(item))
        if [int(index) for index in indices] != list(range(len(indices))):
            raise ValueError("Class indexes must be contiguous and start at zero")
        names = [raw[index] for index in indices]
    else:
        raise ValueError("Dataset must define class names")
    if not names or any(not isinstance(name, str) or not name.strip() for name in names):
        raise ValueError("Dataset class names must be nonempty strings")
    return [name.strip() for name in names]


def annotation(line: str, class_count: int) -> tuple[int, float, float, float, float]:
    parts = line.split()
    if len(parts) != 5:
        raise ValueError("A YOLO detection label must have five fields")
    try:
        class_id = int(parts[0])
        x, y, width, height = (float(value) for value in parts[1:])
    except ValueError as error:
        raise ValueError("A YOLO detection label has a nonnumeric field") from error
    if not 0 <= class_id < class_count:
        raise ValueError("Annotation references an unknown class")
    if not (0 <= x <= 1 and 0 <= y <= 1 and 0 < width <= 1 and 0 < height <= 1):
        raise ValueError("Annotation contains an invalid normalized box")
    # Source annotations are rounded to five decimals; allow half a final digit.
    if x - width / 2 < -1e-5 or x + width / 2 > 1 + 1e-5 or y - height / 2 < -1e-5 or y + height / 2 > 1 + 1e-5:
        raise ValueError("Annotation box crosses the image boundary")
    return class_id, x, y, width, height


def _within(path: Path, root: Path) -> Path:
    resolved = path.resolve()
    if not resolved.is_relative_to(root):
        raise ValueError("Dataset path escapes the authorized storage root")
    return resolved


def _split_directory(value: object, split: str, dataset_root: Path) -> Path:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Missing {split} split path in data.yaml")
    raw = value.strip().replace("\\", "/").rstrip("/")
    if ":" in raw or raw.startswith("/"):
        raise ValueError(f"Unsafe {split} split path in data.yaml")
    if raw.startswith("../"):
        # Roboflow exports often use ../train/images although train is beside data.yaml.
        raw = raw[3:]
    elif raw.startswith("./"):
        raw = raw[2:]
    parts = raw.split("/")
    allowed = {"val", "valid"} if split == "val" else {split}
    if len(parts) != 2 or not ((parts[0] in allowed and parts[1] == "images") or (parts[0] == "images" and parts[1] in allowed)):
        raise ValueError(f"Unsafe or unsupported {split} split path in data.yaml: {value!r}. Use {split}/images or images/{split} inside this dataset.")
    candidate = _within(dataset_root / raw, dataset_root)
    if not candidate.is_dir():
        raise ValueError(f"Missing {split} image directory for {value!r}. Expected {raw} inside this dataset.")
    return candidate


def _label_path(image: Path) -> Path:
    parts = list(image.parts)
    positions = [index for index, part in enumerate(parts) if part == "images"]
    if not positions:
        raise ValueError(f"Image is not under an images directory: {image}")
    parts[positions[-1]] = "labels"
    return Path(*parts).with_suffix(".txt")


def load_dataset(path: str | Path, storage_root: str | Path) -> DatasetInfo:
    import yaml
    from PIL import Image

    root = Path(storage_root).resolve(strict=True)
    config = _within(Path(path), root)
    if not config.is_file():
        raise ValueError("Dataset YAML does not exist")
    data = yaml.safe_load(config.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Dataset YAML must contain a mapping")
    dataset_root = config.parent.resolve(strict=True)
    names = class_names(data.get("names"))
    if "nc" in data and int(data["nc"]) != len(names):
        raise ValueError("nc disagrees with the class mapping")
    splits: dict[str, Path] = {}
    image_counts: dict[str, int] = {}
    annotation_counts: dict[str, int] = {}
    hashes: dict[str, list[tuple[str, Path]]] = {}
    for split in ("train", "val", "test"):
        value = data.get(split)
        if value is None and split == "val":
            value = data.get("valid")
        if value is None:
            continue
        candidate = _split_directory(value, split, dataset_root)
        splits[split] = candidate
        images = sorted(item for item in candidate.rglob("*") if item.suffix.lower() in IMAGE_SUFFIXES)
        if not images:
            raise ValueError(f"Empty {split} image directory")
        image_counts[split] = len(images)
        annotation_counts[split] = 0
        for image in images:
            _within(image, dataset_root)
            with Image.open(image) as opened:
                opened.verify()
            label = _within(_label_path(image), dataset_root)
            if label.exists():
                for line_number, line in enumerate(label.read_text(encoding="utf-8").splitlines(), 1):
                    if line.strip():
                        try:
                            annotation(line, len(names))
                        except ValueError as error:
                            raise ValueError(f"{label}:{line_number}: {error}") from error
                        annotation_counts[split] += 1
            digest = sha256(image.read_bytes()).hexdigest()
            hashes.setdefault(digest, []).append((split, image))
    if not {"train", "val"} <= splits.keys():
        raise ValueError("train and val image splits are required")
    duplicates = [[str(image) for _, image in group] for group in hashes.values() if len({split for split, _ in group}) > 1]
    if duplicates:
        raise ValueError(f"Identical images appear in multiple splits: {len(duplicates)} groups")
    return DatasetInfo(config.parent, config, names, splits, image_counts, annotation_counts, duplicates)


def write_training_yaml(info: DatasetInfo, destination: Path) -> Path:
    import yaml

    destination.parent.mkdir(parents=True, exist_ok=True)
    data = {"path": str(info.root), **{split: str(directory) for split, directory in info.splits.items()}, "names": dict(enumerate(info.names)), "nc": len(info.names)}
    destination.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return destination
