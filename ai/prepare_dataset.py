"""Create a deterministic train/validation/held-out test YOLO dataset from the CC BY 4.0 archive."""

from __future__ import annotations

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import random
import sys
import zipfile


def prepare(archive: Path, destination: Path) -> Path:
    if destination.exists():
        raise FileExistsError(f"Dataset destination already exists: {destination}")
    destination.mkdir(parents=True)
    try:
        with zipfile.ZipFile(archive) as source:
            prefix = "construction-ppe/"
            manifest = [json.loads(line) for line in source.read(prefix + "manifest.jsonl").splitlines()]
            by_split = Counter(item["split"] for item in manifest)
            if by_split != {"train": 800, "val": 200}:
                raise ValueError(f"Unexpected original split: {by_split}")
            validation = sorted(item["file"] for item in manifest if item["split"] == "val")
            random.Random(42).shuffle(validation)
            held_out = set(validation[:100])
            mapping = []
            for item in manifest:
                original = item["split"]
                split = "test" if original == "val" and item["file"] in held_out else original
                filename = PurePosixPath(item["file"])
                if filename.name != item["file"] or filename.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    raise ValueError("Unsafe image filename in source manifest")
                for kind, suffix in (("images", filename.suffix), ("labels", ".txt")):
                    member = prefix + f"{kind}/{original}/{filename.stem}{suffix}"
                    content = source.read(member)
                    if kind == "images" and sha256(content).hexdigest() != item["sha256"]:
                        raise ValueError(f"Image checksum mismatch: {filename.name}")
                    target = destination / kind / split / f"{filename.stem}{suffix}"
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(content)
                mapping.append({"file": filename.name, "originalSplit": original, "split": split,
                                "sha256": item["sha256"], "annotations": item["annotations"]})
            for name in ("LICENSE.txt", "README.md"):
                (destination / name).write_bytes(source.read(prefix + name))
            original_yaml = source.read(prefix + "data.yaml").decode("utf-8")
            names = original_yaml.split("names:\n", 1)[1]
            (destination / "data.yaml").write_text(
                "train: images/train\nval: images/val\ntest: images/test\nnames:\n" + names,
                encoding="utf-8",
            )
            (destination / "split-manifest.json").write_text(json.dumps({
                "source": "https://docs.ultralytics.com/datasets/detect/construction-ppe/",
                "sourceArchive": str(archive.resolve()), "sourceArchiveSha256": sha256(archive.read_bytes()).hexdigest(),
                "license": "CC BY 4.0", "attribution": "Ultralytics Construction-PPE Dataset, Ultralytics team, November 2026",
                "change": "Original 200 validation images divided into 100 validation and 100 held-out test images with seed 42.",
                "counts": dict(Counter(item["split"] for item in mapping)), "images": mapping,
            }, ensure_ascii=False, indent=2), encoding="utf-8")
    except BaseException:
        # Preserve evidence of a partial preparation rather than silently reusing it.
        (destination / "INCOMPLETE").write_text("Dataset preparation failed. Inspect and remove this directory before retrying.", encoding="utf-8")
        raise
    return destination / "data.yaml"


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: prepare_dataset.py ARCHIVE.zip DESTINATION")
    print(prepare(Path(sys.argv[1]), Path(sys.argv[2])))
