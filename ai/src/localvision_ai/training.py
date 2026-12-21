"""Real, isolated Ultralytics YOLO11 fine-tuning."""

from __future__ import annotations

from datetime import datetime, timezone
import json
import os
from pathlib import Path
from time import monotonic
from uuid import uuid4

from .artifacts import model_manifest, training_history, write_json
from .config import TrainConfig, safe_run_name
from .datasets import load_dataset, write_training_yaml


def _device(requested: str) -> str | int:
    import torch

    if requested == "cuda":
        if not torch.cuda.is_available():
            raise RuntimeError("CUDA was requested but PyTorch cannot use the GPU; no CPU fallback was selected")
        probe = torch.ones((32, 32), device="cuda")
        torch.cuda.synchronize()
        if float((probe @ probe).sum().item()) <= 0:
            raise RuntimeError("CUDA matrix computation failed")
        return 0
    return "cpu"


def train(config: TrainConfig, run_name: str | None = None) -> Path:
    os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
    from ultralytics import YOLO

    info = load_dataset(config.data, config.storage_root)
    device = _device(config.device)
    runs_root = config.runs_root.resolve()
    runs_root.mkdir(parents=True, exist_ok=True)
    run_name = safe_run_name(run_name or f"{config.architecture}-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}")
    run_dir = runs_root / run_name
    run_dir.mkdir(exist_ok=False)
    normalized = write_training_yaml(info, run_dir / "dataset.yaml")
    started = monotonic()
    write_json(run_dir / "run.json", {"state": "running", "configuration": json.loads(config.as_json()), "dataset": json.loads(info.model_dump_json()), "startedUtc": datetime.now(timezone.utc).isoformat()})
    model = YOLO(config.official_weights)

    def progress(trainer: object) -> None:
        epoch = int(getattr(trainer, "epoch")) + 1
        write_json(run_dir / "progress.json", {"epoch": epoch, "epochs": config.epochs, "progress": round(100 * epoch / config.epochs, 2), "elapsedSeconds": round(monotonic() - started, 2)})

    model.add_callback("on_train_epoch_end", progress)
    try:
        model.train(data=str(normalized), epochs=config.epochs, imgsz=config.imgsz, batch=config.batch,
                    workers=config.workers, device=device, amp=config.amp, patience=config.patience,
                    seed=config.seed, project=str(runs_root), name=run_name, exist_ok=True,
                    save=True, plots=True, verbose=True)
        best = run_dir / "weights" / "best.pt"
        last = run_dir / "weights" / "last.pt"
        if not best.is_file() or not last.is_file():
            raise RuntimeError("Training ended without best.pt and last.pt checkpoints")
        history = training_history(run_dir / "results.csv")
        if not history:
            raise RuntimeError("Training ended without epoch metrics in results.csv")
        write_json(run_dir / "manifest.json", model_manifest(best, info.names, config.architecture, normalized))
        write_json(run_dir / "run.json", {"state": "completed", "configuration": json.loads(config.as_json()), "dataset": json.loads(info.model_dump_json()),
                    "durationSeconds": round(monotonic() - started, 2), "epochsCompleted": len(history), "bestCheckpoint": str(best), "lastCheckpoint": str(last)})
    except BaseException as error:
        write_json(run_dir / "run.json", {"state": "interrupted" if isinstance(error, KeyboardInterrupt) else "failed", "error": str(error),
                    "configuration": json.loads(config.as_json()), "durationSeconds": round(monotonic() - started, 2), "lastCheckpoint": str(run_dir / "weights" / "last.pt")})
        raise
    return run_dir


def resume(checkpoint: Path) -> Path:
    os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
    from ultralytics import YOLO

    checkpoint = checkpoint.resolve(strict=True)
    if checkpoint.name != "last.pt" or checkpoint.parent.name != "weights":
        raise ValueError("Resume requires an existing weights/last.pt checkpoint")
    run_dir = checkpoint.parent.parent
    record_path = run_dir / "run.json"
    if not record_path.is_file():
        raise ValueError("Missing run metadata for checkpoint")
    record = json.loads(record_path.read_text(encoding="utf-8"))
    config = record["configuration"]
    completed_epochs = len(training_history(run_dir / "results.csv"))
    if completed_epochs >= int(config["epochs"]):
        raise ValueError("All configured epochs are already recorded; evaluate the checkpoint instead of resuming")
    info = load_dataset(config["data"], config["storage_root"])
    started = monotonic()
    model = YOLO(str(checkpoint))

    def progress(trainer: object) -> None:
        epoch = int(getattr(trainer, "epoch")) + 1
        write_json(run_dir / "progress.json", {"epoch": epoch, "epochs": config["epochs"],
                    "progress": round(100 * epoch / config["epochs"], 2),
                    "elapsedSecondsSinceResume": round(monotonic() - started, 2)})

    model.add_callback("on_train_epoch_end", progress)
    try:
        record["state"] = "running"
        write_json(record_path, record)
        model.train(resume=True)
        best = run_dir / "weights" / "best.pt"
        history = training_history(run_dir / "results.csv")
        if not best.is_file() or not history:
            raise RuntimeError("Resumed training ended without checkpoint and epoch metrics")
        write_json(run_dir / "manifest.json", model_manifest(best, info.names, config["architecture"], run_dir / "dataset.yaml"))
        record.update({"state": "completed", "epochsCompleted": len(history), "bestCheckpoint": str(best),
                       "lastCheckpoint": str(checkpoint),
                       "durationSeconds": round(float(record.get("durationSeconds", 0)) + monotonic() - started, 2)})
        record.pop("error", None)
        write_json(record_path, record)
    except BaseException as error:
        record.update({"state": "interrupted" if isinstance(error, KeyboardInterrupt) else "failed", "error": str(error),
                       "lastCheckpoint": str(checkpoint),
                       "durationSeconds": round(float(record.get("durationSeconds", 0)) + monotonic() - started, 2)})
        write_json(record_path, record)
        raise
    return run_dir
