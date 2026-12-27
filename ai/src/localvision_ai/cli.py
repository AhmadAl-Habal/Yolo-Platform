"""Standalone commands for dataset validation, training, evaluation, and inference."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys


def parser() -> argparse.ArgumentParser:
    command = argparse.ArgumentParser(prog="localvision_ai.cli")
    sub = command.add_subparsers(dest="cmd", required=True)
    sub.add_parser("hardware")
    validate = sub.add_parser("validate-dataset")
    validate.add_argument("yaml", type=Path)
    validate.add_argument("--storage-root", required=True, type=Path)

    train = sub.add_parser("train")
    train.add_argument("--data", required=True, type=Path)
    train.add_argument("--storage-root", required=True, type=Path)
    train.add_argument("--runs-root", required=True, type=Path)
    train.add_argument("--architecture", choices=("yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"), default="yolo11n")
    train.add_argument("--epochs", type=int, default=3)
    train.add_argument("--imgsz", type=int, default=640)
    train.add_argument("--batch", type=int, default=8)
    train.add_argument("--workers", type=int, default=2)
    train.add_argument("--device", choices=("cuda", "cpu"), default="cuda")
    train.add_argument("--no-amp", action="store_true")
    train.add_argument("--patience", type=int, default=12)
    train.add_argument("--seed", type=int, default=42)

    resume = sub.add_parser("resume")
    resume.add_argument("--checkpoint", required=True, type=Path)

    evaluate = sub.add_parser("evaluate")
    evaluate.add_argument("--weights", required=True, type=Path)
    evaluate.add_argument("--data", required=True, type=Path)
    evaluate.add_argument("--storage-root", required=True, type=Path)
    evaluate.add_argument("--device", choices=("cuda", "cpu"), default="cuda")
    evaluate.add_argument("--imgsz", type=int, default=640)
    evaluate.add_argument("--batch", type=int, default=8)
    evaluate.add_argument("--split", choices=("val", "test"), default="test")

    infer = sub.add_parser("infer")
    infer.add_argument("--weights", required=True, type=Path)
    infer.add_argument("--images", nargs="+", required=True, type=Path)
    infer.add_argument("--output-root", required=True, type=Path)
    infer.add_argument("--device", choices=("cuda", "cpu"), default="cpu")
    infer.add_argument("--confidence", type=float, default=0.25)
    infer.add_argument("--iou", type=float, default=0.45)
    return command


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    args = parser().parse_args()
    if args.cmd == "hardware":
        from .hardware import inspect
        result = inspect()
    elif args.cmd == "validate-dataset":
        from .datasets import load_dataset
        result = json.loads(load_dataset(args.yaml, args.storage_root).model_dump_json())
    elif args.cmd == "train":
        from .config import TrainConfig
        from .training import train
        result = str(train(TrainConfig(data=args.data, storage_root=args.storage_root, runs_root=args.runs_root,
                                       architecture=args.architecture, epochs=args.epochs, imgsz=args.imgsz,
                                       batch=args.batch, workers=args.workers, device=args.device,
                                       amp=not args.no_amp, patience=args.patience, seed=args.seed)))
    elif args.cmd == "resume":
        from .training import resume
        result = str(resume(args.checkpoint))
    elif args.cmd == "evaluate":
        from .evaluation import evaluate
        result = str(evaluate(args.weights, args.data, args.storage_root, args.device, args.imgsz, args.batch, args.split))
    else:
        from .inference import infer
        result = str(infer(args.weights, args.images, args.output_root, args.device, args.confidence, args.iou))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
