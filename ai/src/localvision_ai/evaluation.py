"""Held-out YOLO detection evaluation and structured metric export."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from time import monotonic

from .artifacts import model_manifest, training_history, write_json
from .datasets import load_dataset, write_training_yaml
from .training import _device


def metric_payload(box: object, names: list[str], split: str, duration: float, history: list[dict[str, float]], confusion: list[list[float]] | None) -> dict:
    per_class = []
    for position, class_index in enumerate(getattr(box, "ap_class_index", [])):
        precision, recall, map50, map5095 = box.class_result(position)
        per_class.append({"index": int(class_index), "name": names[int(class_index)], "precision": float(precision),
                          "recall": float(recall), "mAP50": float(map50), "mAP50_95": float(map5095)})
    return {"schemaVersion": 1, "split": split, "precision": float(box.mp), "recall": float(box.mr),
            "mAP50": float(box.map50), "mAP50_95": float(box.map), "perClass": per_class,
            "confusionMatrix": confusion, "trainingHistory": history, "evaluationDurationSeconds": round(duration, 2)}


def evaluate(weights: Path, data: Path, storage_root: Path, device: str = "cuda", imgsz: int = 640, batch: int = 8, split: str = "test") -> Path:
    from ultralytics import YOLO

    weights = weights.resolve(strict=True)
    info = load_dataset(data, storage_root)
    selected = split
    if selected not in {"val", "test"} or selected not in info.splits:
        raise ValueError(f"Unavailable evaluation split: {selected}")
    destination = weights.parent.parent / f"evaluation-{selected}"
    if destination.exists():
        raise FileExistsError(f"Evaluation directory already exists: {destination}")
    normalized = write_training_yaml(info, weights.parent.parent / "dataset.yaml")
    started = monotonic()
    metrics = YOLO(str(weights)).val(data=str(normalized), split=selected, imgsz=imgsz, batch=batch, workers=0,
                                     device=_device(device), plots=True, project=str(weights.parent.parent),
                                     name=destination.name, exist_ok=False, verbose=True)
    confusion = getattr(getattr(metrics, "confusion_matrix", None), "matrix", None)
    history = training_history(weights.parent.parent / "results.csv")
    result = metric_payload(metrics.box, info.names, selected, monotonic() - started, history,
                            confusion.tolist() if confusion is not None else None)
    result["evaluatedUtc"] = datetime.now(timezone.utc).isoformat()
    result["checkpoint"] = str(weights)
    result["classMapping"] = [{"index": index, "name": name} for index, name in enumerate(info.names)]
    run_record = weights.parent.parent / "run.json"
    if run_record.is_file():
        recorded = json.loads(run_record.read_text(encoding="utf-8"))
        result["trainingDurationSeconds"] = recorded.get("durationSeconds")
        result["recordedTrainingTimeSeconds"] = recorded.get("recordedTrainingTimeSeconds")
        architecture = recorded.get("configuration", {}).get("architecture", "unknown")
    else:
        architecture = "unknown"
    output = write_json(destination / "evaluation.json", result)
    manifest = model_manifest(weights, info.names, architecture, normalized, output)
    write_json(weights.parent.parent / "manifest.json", manifest)
    return output
