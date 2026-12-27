"""Run one owner-authorized, separately named vehicle comparison experiment."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from datetime import datetime, timezone

from localvision_ai.config import TrainConfig
from localvision_ai.training import train
from localvision_ai.evaluation import evaluate

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--batch", type=int, default=4)
    args = parser.parse_args()
    root = Path.cwd().resolve()
    dataset_root = root / "storage/files/datasets"
    runs_root = root / "storage/files/runs"
    run_name = f"vehicle-{args.name}-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}"
    config = TrainConfig(data=args.dataset.resolve(strict=True), storage_root=dataset_root, runs_root=runs_root,
                         architecture="yolo11n", epochs=args.epochs, imgsz=640, batch=args.batch,
                         workers=2, device="cuda", amp=True, patience=15, seed=42)
    directory = train(config, run_name=run_name)
    validation = evaluate(directory / "weights/best.pt", config.data, dataset_root, "cuda", 640, config.batch, "val")
    test = evaluate(directory / "weights/best.pt", config.data, dataset_root, "cuda", 640, config.batch, "test")
    (directory / "comparison-evaluation-paths.json").write_text(json.dumps({"validation": str(validation), "test": str(test)}, indent=2), encoding="utf-8")
    print(json.dumps({"run": str(directory), "validation": str(validation), "test": str(test)}), flush=True)


if __name__ == "__main__":
    main()
