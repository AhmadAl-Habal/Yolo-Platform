"""Validated, domain-independent YOLO training settings."""

from dataclasses import asdict, dataclass
import json
from pathlib import Path
import re


@dataclass(frozen=True)
class TrainConfig:
    data: Path
    storage_root: Path
    runs_root: Path
    architecture: str = "yolo11n"
    epochs: int = 3
    imgsz: int = 640
    batch: int = 8
    workers: int = 2
    device: str = "cuda"
    amp: bool = True
    patience: int = 12
    seed: int = 42

    def __post_init__(self) -> None:
        if self.architecture not in {"yolo11n", "yolo11s"}:
            raise ValueError("Architecture must be yolo11n or yolo11s")
        if self.device not in {"cuda", "cpu"}:
            raise ValueError("Device must be cuda or cpu")
        if not 1 <= self.epochs <= 1000 or not 1 <= self.batch <= 512 or not 0 <= self.workers <= 32:
            raise ValueError("Invalid epochs, batch, or workers")
        if self.imgsz < 64 or self.imgsz > 2048 or self.imgsz % 32:
            raise ValueError("Image size must be a multiple of 32 between 64 and 2048")
        if not 0 <= self.patience <= 1000 or not 0 <= self.seed < 2**32:
            raise ValueError("Invalid patience or seed")

    @property
    def official_weights(self) -> str:
        return f"{self.architecture}.pt"

    def as_json(self) -> str:
        return json.dumps(asdict(self), default=str, ensure_ascii=False, indent=2)


def safe_run_name(value: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,79}", value):
        raise ValueError("Run name must use letters, digits, underscores, or hyphens")
    return value
