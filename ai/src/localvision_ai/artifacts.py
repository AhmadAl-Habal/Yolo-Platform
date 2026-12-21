"""Stable JSON and checkpoint metadata for standalone runs."""

from __future__ import annotations

import csv
from hashlib import sha256
import json
from pathlib import Path
from time import sleep
from typing import Any
from uuid import uuid4


def write_json(path: Path, value: dict[str, Any]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + f".{uuid4().hex}.tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    for attempt in range(8):
        try:
            temporary.replace(path)
            break
        except PermissionError:
            if attempt == 7:
                raise
            sleep(0.02)
    return path


def checksum(path: Path) -> str:
    digest = sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def training_history(path: Path) -> list[dict[str, float]]:
    if not path.is_file():
        return []
    with path.open(encoding="utf-8-sig", newline="") as source:
        return [{key.strip(): float(value) for key, value in row.items() if key and value and value.strip()} for row in csv.DictReader(source)]


def model_manifest(weights: Path, names: list[str], architecture: str, dataset_yaml: Path, metrics_path: Path | None = None) -> dict[str, Any]:
    if not weights.is_file():
        raise FileNotFoundError(weights)
    return {
        "schemaVersion": 1,
        "format": "PYTORCH",
        "architecture": architecture,
        "artifact": str(weights.resolve()),
        "sha256": checksum(weights),
        "bytes": weights.stat().st_size,
        "datasetYaml": str(dataset_yaml.resolve()),
        "classMapping": [{"index": index, "name": name} for index, name in enumerate(names)],
        "evaluation": str(metrics_path.resolve()) if metrics_path else None,
    }
