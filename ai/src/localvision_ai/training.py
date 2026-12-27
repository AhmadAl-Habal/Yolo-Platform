"""Real, isolated Ultralytics YOLO11 fine-tuning."""

from __future__ import annotations

from datetime import datetime, timezone
import json
import os
from pathlib import Path
from time import monotonic
from uuid import uuid4
import importlib.metadata
import sys

from .artifacts import checksum, model_manifest, training_history, write_json
from .config import TrainConfig, safe_run_name
from .datasets import load_dataset, write_training_yaml
from .base_models import installed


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
    source: Path | str
    source_sha: str | None = None
    if config.init_mode == "pretrained":
        source, source_info = installed(config.base_model_id or config.architecture,
                                        runs_root.parent / "base-models", Path(__file__).resolve().parents[3])
        source_sha = source_info["sha256"]
    elif config.init_mode == "custom":
        from .api import trusted_model
        source, source_info = trusted_model(config.source_model_key or "")
        source_sha = source_info["sha256"]
        if source_info.get("architecture") != config.architecture:
            raise ValueError("Custom model architecture does not match the selected architecture")
    elif config.init_mode == "scratch":
        source = f"{config.architecture}.yaml"
    else:
        raise ValueError("Resume an existing run with resume(), not a new train() run")
    run_dir = runs_root / run_name
    run_dir.mkdir(exist_ok=False)
    normalized = write_training_yaml(info, run_dir / "dataset.yaml")
    started = monotonic()
    provenance = {"initializationMode": config.init_mode, "sourceModelKey": config.source_model_key,
                  "baseModelId": config.base_model_id or config.architecture if config.init_mode == "pretrained" else None,
                  "sourceSha256": source_sha, "python": sys.version.split()[0],
                  "torch": importlib.metadata.version("torch"), "ultralytics": importlib.metadata.version("ultralytics"),
                  "device": config.device, "classMapping": info.names}
    effective = {**config.training_kwargs(), "device": device, "data": str(normalized), "model": str(source),
                 "pretrained": config.init_mode != "scratch", "project": str(runs_root), "name": run_name,
                 "save": True, "plots": True}
    started_utc = datetime.now(timezone.utc).isoformat()
    write_json(run_dir / "run.json", {"state": "running", "configuration": json.loads(config.as_json()), "effectiveConfiguration": effective, "provenance": provenance,
                                        "dataset": json.loads(info.model_dump_json()), "startedUtc": started_utc})

    def progress(trainer: object) -> None:
        import torch
        epoch = int(getattr(trainer, "epoch")) + 1
        write_json(run_dir / "progress.json", {"epoch": epoch, "epochs": config.epochs, "progress": round(100 * epoch / config.epochs, 2),
                                                "elapsedSeconds": round(monotonic() - started, 2),
                                                "gpuMemoryBytes": torch.cuda.max_memory_reserved() if config.device == "cuda" else None})

    try:
        model = YOLO(str(source))
        model.add_callback("on_train_epoch_end", progress)
        model.train(data=str(normalized), device=device, project=str(runs_root), name=run_name, exist_ok=True,
                    save=True, plots=True, verbose=True, pretrained=config.init_mode != "scratch",
                    **config.training_kwargs())
        optimizer = getattr(getattr(model, "trainer", None), "optimizer", None)
        if optimizer is not None:
            defaults = getattr(optimizer, "defaults", {})
            effective["resolvedOptimizer"] = type(optimizer).__name__
            effective["resolvedOptimizerDefaults"] = {key: value for key in ("lr", "momentum", "betas", "weight_decay")
                                                      if (value := defaults.get(key)) is not None}
        if config.optimizer == "auto":
            effective["autoOptimizerOverrides"] = ["lr0", "momentum"]
        best = run_dir / "weights" / "best.pt"
        last = run_dir / "weights" / "last.pt"
        if not best.is_file() or not last.is_file():
            raise RuntimeError("Training ended without best.pt and last.pt checkpoints")
        history = training_history(run_dir / "results.csv")
        if not history:
            raise RuntimeError("Training ended without epoch metrics in results.csv")
        write_json(run_dir / "manifest.json", model_manifest(best, info.names, config.architecture, normalized))
        write_json(run_dir / "run.json", {"state": "completed", "configuration": json.loads(config.as_json()), "effectiveConfiguration": effective, "dataset": json.loads(info.model_dump_json()),
                    "provenance": provenance, "startedUtc": started_utc, "finishedUtc": datetime.now(timezone.utc).isoformat(),
                    "durationSeconds": round(monotonic() - started, 2), "epochsCompleted": len(history), "bestCheckpoint": str(best), "lastCheckpoint": str(last),
                    "bestCheckpointSha256": checksum(best), "lastCheckpointSha256": checksum(last)})
    except BaseException as error:
        write_json(run_dir / "run.json", {"state": "interrupted" if isinstance(error, KeyboardInterrupt) else "failed", "error": str(error),
                    "configuration": json.loads(config.as_json()), "effectiveConfiguration": effective, "dataset": json.loads(info.model_dump_json()),
                    "provenance": provenance, "startedUtc": started_utc,
                    "durationSeconds": round(monotonic() - started, 2), "lastCheckpoint": str(run_dir / "weights" / "last.pt")})
        raise
    return run_dir


def resume_eligibility(checkpoint: Path) -> dict:
    checkpoint = checkpoint.resolve(strict=True)
    if checkpoint.name != "last.pt" or checkpoint.parent.name != "weights":
        raise ValueError("Resume requires an existing weights/last.pt checkpoint")
    run_dir = checkpoint.parent.parent
    record_path = run_dir / "run.json"
    if not record_path.is_file():
        raise ValueError("Missing run metadata for checkpoint")
    record = json.loads(record_path.read_text(encoding="utf-8"))
    if record.get("state") == "completed":
        raise ValueError("Completed runs cannot be resumed; start a new fine-tuning experiment")
    if record.get("state") in {"failed", "cancelled"}:
        raise ValueError("Failed or cancelled runs cannot be resumed")
    config = record["configuration"]
    history = training_history(run_dir / "results.csv")
    completed_epochs = len(history)
    if not history or any(row.get("epoch") != n for n, row in enumerate(history, 1)):
        raise ValueError("Resume requires a contiguous training history")
    if completed_epochs >= int(config["epochs"]):
        raise ValueError("All configured epochs are already recorded; evaluate the checkpoint instead")
    import torch
    import pickle
    try:
        state = torch.load(checkpoint, map_location="cpu", weights_only=False)
    except (EOFError, RuntimeError, pickle.UnpicklingError) as error:
        raise ValueError("Incomplete resume checkpoint") from error
    if not isinstance(state, dict) or not isinstance(state.get("optimizer"), dict) or not isinstance(state.get("epoch"), int):
        raise ValueError("Checkpoint lacks optimizer and epoch state required for a true resume")
    if state["epoch"] + 1 != completed_epochs:
        raise ValueError("Checkpoint epoch does not match the recorded training history")
    args = state.get("train_args", {})
    if args and (Path(args.get("save_dir") or "").resolve() != run_dir.resolve()
                 or Path(args.get("data") or "").resolve() != (run_dir / "dataset.yaml").resolve()
                 or args.get("epochs") != config["epochs"]):
        raise ValueError("Checkpoint belongs to another run or training configuration")
    return {"runDirectory": run_dir.name, "completedEpochs": completed_epochs, "epochs": int(config["epochs"]),
            "optimizerEntries": len(state["optimizer"].get("state", {})), "checkpointSha256": checksum(checkpoint),
            "architecture": config["architecture"], "configuration": config}


def restored_state(trainer, eligibility: dict) -> dict:
    """Ultralytics reconstructs the LR scheduler from the last completed epoch."""
    completed = eligibility["completedEpochs"]
    if trainer.start_epoch != completed or trainer.epochs != eligibility["epochs"]:
        raise RuntimeError("Trainer did not resume at the checkpoint epoch")
    if trainer.scheduler.last_epoch != completed - 1:
        raise RuntimeError("Resumed scheduler is out of sync with the checkpoint")
    entries = len(trainer.optimizer.state)
    if entries != eligibility["optimizerEntries"]:
        raise RuntimeError("Trainer did not restore checkpoint optimizer state")
    return {"startEpoch": completed + 1, "schedulerLastEpoch": trainer.scheduler.last_epoch,
            "optimizerEntries": entries, "optimizer": type(trainer.optimizer).__name__}


def resume(checkpoint: Path, job_id: str | None = None) -> Path:
    os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
    from ultralytics import YOLO

    eligibility = resume_eligibility(checkpoint)
    checkpoint = checkpoint.resolve(strict=True)
    run_dir = checkpoint.parent.parent
    record_path = run_dir / "run.json"
    if not record_path.is_file():
        raise ValueError("Missing run metadata for checkpoint")
    record = json.loads(record_path.read_text(encoding="utf-8"))
    config = record["configuration"]
    assert eligibility["completedEpochs"] < eligibility["epochs"]
    info = load_dataset(config["data"], config["storage_root"])
    previous = training_history(run_dir / "results.csv")
    progress_path = run_dir / "progress.json"
    if progress_path.is_file():
        elapsed = json.loads(progress_path.read_text(encoding="utf-8")).get("elapsedSeconds", 0)
        record["durationSeconds"] = max(float(record.get("durationSeconds", 0)), float(elapsed))
    started = monotonic()
    model = YOLO(str(checkpoint))

    def verify_start(trainer) -> None:
        if Path(trainer.save_dir).resolve() != run_dir:
            raise RuntimeError("Trainer selected a different resume directory")
        events[-1].update(restored_state(trainer, eligibility))
        record.setdefault("effectiveConfiguration", {})["resolvedOptimizer"] = events[-1]["optimizer"]
        write_json(record_path, record)

    def progress(trainer: object) -> None:
        import torch
        epoch = int(getattr(trainer, "epoch")) + 1
        write_json(run_dir / "progress.json", {"epoch": epoch, "epochs": config["epochs"],
                    "progress": round(100 * epoch / config["epochs"], 2),
                    "elapsedSeconds": round(float(record.get("durationSeconds", 0)) + monotonic() - started, 2),
                    "elapsedSecondsSinceResume": round(monotonic() - started, 2),
                    "gpuMemoryBytes": torch.cuda.max_memory_reserved() if config["device"] == "cuda" else None})

    model.add_callback("on_train_start", verify_start)
    model.add_callback("on_train_epoch_end", progress)
    try:
        record["state"] = "running"
        events = record.setdefault("resumeEvents", [])
        events.append({"jobId": job_id, "startedUtc": datetime.now(timezone.utc).isoformat(),
                       "checkpointSha256": eligibility["checkpointSha256"], "fromEpoch": eligibility["completedEpochs"]})
        write_json(record_path, record)
        model.train(resume=True)
        best = run_dir / "weights" / "best.pt"
        history = training_history(run_dir / "results.csv")
        if (not best.is_file() or not checkpoint.is_file() or "startEpoch" not in events[-1]
                or history[:len(previous)] != previous or not len(previous) < len(history) <= config["epochs"]
                or any(row.get("epoch") != n for n, row in enumerate(history, 1))):
            raise RuntimeError("Resume did not append consecutive epochs and preserve the previous training history")
        write_json(run_dir / "manifest.json", model_manifest(best, info.names, config["architecture"], run_dir / "dataset.yaml"))
        record.update({"state": "completed", "epochsCompleted": len(history), "bestCheckpoint": str(best),
                       "lastCheckpoint": str(checkpoint),
                       "bestCheckpointSha256": checksum(best), "lastCheckpointSha256": checksum(checkpoint),
                       "finishedUtc": datetime.now(timezone.utc).isoformat(),
                       "durationSeconds": round(float(record.get("durationSeconds", 0)) + monotonic() - started, 2)})
        events[-1]["finishedUtc"] = datetime.now(timezone.utc).isoformat()
        events[-1]["state"] = "completed"
        record.pop("error", None)
        write_json(record_path, record)
    except BaseException as error:
        record.update({"state": "interrupted" if isinstance(error, KeyboardInterrupt) else "failed", "error": str(error),
                       "lastCheckpoint": str(checkpoint),
                       "durationSeconds": round(float(record.get("durationSeconds", 0)) + monotonic() - started, 2)})
        events[-1]["finishedUtc"] = datetime.now(timezone.utc).isoformat()
        events[-1]["state"] = record["state"]
        write_json(record_path, record)
        raise
    return run_dir
