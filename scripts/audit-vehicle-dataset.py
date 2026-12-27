"""Inspect and safely extract one owner-supplied YOLO ZIP for comparison.

Only byte-identical repeated root data.yaml entries are tolerated. Original ZIPs
are never modified; existing output directories are never overwritten.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import sys
from zipfile import ZipFile

from PIL import Image, ImageOps
import yaml

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

parser = argparse.ArgumentParser()
parser.add_argument("archive", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
archive = args.archive.resolve(strict=True)
output = args.output.resolve()
if output.exists():
    raise SystemExit(f"Output already exists: {output}")
temporary = output.with_name(output.name + ".extracting")
if temporary.exists():
    raise SystemExit(f"Temporary output already exists: {temporary}")
temporary.mkdir(parents=True)

def safe_name(name: str) -> bool:
    if not name or name.startswith("/") or "\\" in name or re.search(r'[<>:"|?*\x00-\x1f]', name):
        return False
    parts = PurePosixPath(name.rstrip("/")).parts
    return bool(parts) and all(p not in {".", ".."} and not p.endswith((".", " ")) and not re.match(r"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)", p, re.I) for p in parts)

def dhash(image: Image.Image) -> int:
    pixels = list(ImageOps.grayscale(image).resize((9, 8)).get_flattened_data())
    result = 0
    for row in range(8):
        for col in range(8):
            result = (result << 1) | (pixels[row * 9 + col] > pixels[row * 9 + col + 1])
    return int(result)

with ZipFile(archive) as zipped:
    files = [entry for entry in zipped.infolist() if not entry.is_dir()]
    if len(files) > 20000 or sum(e.file_size for e in files) > 3 * 1024**3 or any(e.file_size > 64 * 1024**2 for e in files):
        raise SystemExit("Archive exceeds safe extraction limits")
    if any(not safe_name(e.filename) or stat.S_ISLNK(e.external_attr >> 16) for e in zipped.infolist()):
        raise SystemExit("Archive has an unsafe path or symbolic link")
    groups = defaultdict(list)
    for entry in files:
        groups[entry.filename.casefold()].append(entry)
    repeated = {key: entries for key, entries in groups.items() if len(entries) > 1}
    for name, entries in repeated.items():
        if name != "data.yaml" or len({sha256(zipped.read(entry)).hexdigest() for entry in entries}) != 1:
            raise SystemExit(f"Conflicting or unsupported duplicate archive entry: {name}")
    for entries in groups.values():
        entry = entries[0]
        destination = temporary.joinpath(*PurePosixPath(entry.filename).parts)
        destination.parent.mkdir(parents=True, exist_ok=True)
        with zipped.open(entry) as source, destination.open("xb") as target:
            shutil.copyfileobj(source, target, length=1024 * 1024)

data = yaml.safe_load((temporary / "data.yaml").read_text(encoding="utf-8"))
names = data["names"]
if isinstance(names, dict):
    names = [names[k] for k in sorted(names, key=int)]
if not isinstance(names, list) or not names or int(data.get("nc", len(names))) != len(names):
    raise SystemExit("Invalid class mapping")

with archive.open("rb") as handle:
    archive_digest = sha256()
    for chunk in iter(lambda: handle.read(1024 * 1024), b""):
        archive_digest.update(chunk)
summary = {"archive": str(archive), "archiveSha256": archive_digest.hexdigest(), "names": names,
           "duplicateRootYamlEntries": len(repeated.get("data.yaml", [])), "splits": {}, "issues": [], "exactCrossSplit": [], "nearCrossSplit": []}
hashes = defaultdict(list)
visual_hashes = []
for split in ("train", "valid", "val", "test"):
    directory = temporary / split / "images"
    if not directory.exists():
        continue
    images = sorted(p for p in directory.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".bmp"})
    counts = Counter(); dimensions = Counter(); boxes = defaultdict(list); missing = 0; invalid = 0
    for image_path in images:
        payload = image_path.read_bytes()
        with Image.open(BytesIO(payload)) as image:
            image.verify()
        with Image.open(BytesIO(payload)) as image:
            width, height = image.size; dimensions[f"{width}x{height}"] += 1
            visual_hashes.append((split, str(image_path.relative_to(temporary)), dhash(image)))
        hashes[sha256(payload).hexdigest()].append((split, str(image_path.relative_to(temporary))))
        label = temporary / split / "labels" / image_path.relative_to(directory).with_suffix(".txt")
        if not label.is_file():
            missing += 1
            continue
        for number, line in enumerate(label.read_text(encoding="utf-8-sig").splitlines(), 1):
            try:
                fields = line.split()
                if len(fields) != 5: raise ValueError("expected five values")
                cls = int(fields[0]); x, y, w, h = map(float, fields[1:])
                if not 0 <= cls < len(names) or not all(math.isfinite(v) for v in (x, y, w, h)) or not (0 <= x <= 1 and 0 <= y <= 1 and 0 < w <= 1 and 0 < h <= 1) or x-w/2 < -1e-5 or x+w/2 > 1+1e-5 or y-h/2 < -1e-5 or y+h/2 > 1+1e-5: raise ValueError("invalid class or box")
                counts[str(cls)] += 1; boxes[str(cls)].append([round(w * width, 1), round(h * height, 1)])
            except (ValueError, OverflowError) as error:
                invalid += 1; summary["issues"].append({"path": str(label.relative_to(temporary)), "line": number, "error": str(error)})
    summary["splits"][split] = {"images": len(images), "missingLabels": missing, "invalidLabels": invalid, "annotations": dict(counts), "dimensions": dict(dimensions), "boxPixels": dict(boxes)}
summary["exactCrossSplit"] = [group for group in hashes.values() if len({entry[0] for entry in group}) > 1]
for index, (split, name, value) in enumerate(visual_hashes):
    for other_split, other_name, other_value in visual_hashes[index + 1:]:
        if split != other_split and (value ^ other_value).bit_count() <= 3:
            summary["nearCrossSplit"].append([name, other_name, (value ^ other_value).bit_count()])
(temporary / "comparison-audit.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
try:
    temporary.rename(output)
    final = output
except PermissionError:
    final = temporary
    print("Windows denied the directory rename; verified extraction remains at its temporary path.")
print(json.dumps({"output": str(final), "names": names, "splits": {k: {key: value for key, value in v.items() if key != "boxPixels" and key != "dimensions"} for k, v in summary["splits"].items()}, "exactCrossSplit": len(summary["exactCrossSplit"]), "nearCrossSplitCandidates": len(summary["nearCrossSplit"]), "issues": len(summary["issues"]), "duplicateRootYamlEntries": summary["duplicateRootYamlEntries"]}, ensure_ascii=False))
