"""Build a ZIP accepted by the existing Next.js YOLO importer."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
import sys
import zipfile

from PIL import Image, ImageOps


def safe_label(text: str) -> str:
    adjusted = []
    for line in text.splitlines():
        if not line.strip():
            continue
        class_id, *box = line.split()
        x, y, width, height = map(float, box)
        # Keep coordinates within the importer boundary checks after decimal rounding.
        x = 0.5 if width >= 0.99998 else min(max(x, width / 2 + 0.00001), 1 - width / 2 - 0.00001)
        y = 0.5 if height >= 0.99998 else min(max(y, height / 2 + 0.00001), 1 - height / 2 - 0.00001)
        adjusted.append(f"{class_id} {x:.6f} {y:.6f} {width:.6f} {height:.6f}")
    return "\n".join(adjusted) + "\n"


def package(dataset: Path, destination: Path) -> Path:
    temporary = destination.with_suffix(".tmp.zip")
    if temporary.exists():
        raise FileExistsError(temporary)
    with zipfile.ZipFile(temporary, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=3) as archive:
        for name in ("data.yaml", "LICENSE.txt", "README.md", "split-manifest.json"):
            archive.write(dataset / name, name)
        archive.writestr("PACKAGE-CHANGES.txt", "Adaptation of Ultralytics Construction-PPE (CC BY 4.0): original validation split divided into validation and held-out test; images resized to maximum 1280 pixels and JPEG quality 85; boundary rounding of YOLO labels moved inward by at most 0.00001 in normalized coordinates. Original dataset and license remain in the source archive.\n")
        for split in ("train", "val", "test"):
            for image in sorted((dataset / "images" / split).iterdir()):
                with Image.open(image) as opened:
                    picture = ImageOps.exif_transpose(opened).convert("RGB")
                    picture.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
                    buffer = BytesIO()
                    picture.save(buffer, format="JPEG", quality=85, optimize=True)
                    archive.writestr(f"images/{split}/{image.stem}.jpg", buffer.getvalue())
                label = dataset / "labels" / split / (image.stem + ".txt")
                archive.writestr(f"labels/{split}/{image.stem}.txt", safe_label(label.read_text(encoding="utf-8")))
    if temporary.stat().st_size > 512 * 1024 * 1024:
        raise ValueError("Import package still exceeds the application upload limit")
    with zipfile.ZipFile(temporary) as archive:
        if archive.testzip() is not None:
            raise ValueError("Import package failed ZIP integrity check")
    if destination.exists():
        interrupted = destination.with_suffix(".interrupted.zip")
        if interrupted.exists():
            raise FileExistsError(interrupted)
        destination.rename(interrupted)
    temporary.replace(destination)
    return destination


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: package_dataset_for_import.py DATASET_DIRECTORY DESTINATION.zip")
    print(package(Path(sys.argv[1]), Path(sys.argv[2])))
