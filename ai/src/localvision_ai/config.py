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
    init_mode: str = "pretrained"
    base_model_id: str | None = None
    source_model_key: str | None = None
    resume_run_key: str | None = None
    lr0: float = 0.01
    optimizer: str = "auto"
    weight_decay: float = 0.0005
    momentum: float = 0.937
    warmup_epochs: float = 3.0
    mosaic: float = 1.0
    mixup: float = 0.0
    degrees: float = 0.0
    fliplr: float = 0.5
    freeze: int = 0
    deterministic: bool = True
    cache: str = "none"
    save_period: int = -1

    def __post_init__(self) -> None:
        if self.architecture not in {"yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"}:
            raise ValueError("Architecture must be a supported YOLO11 detection variant")
        if self.device not in {"cuda", "cpu"}:
            raise ValueError("Device must be cuda or cpu")
        if not 1 <= self.epochs <= 1000 or not 1 <= self.batch <= 512 or not 0 <= self.workers <= 32:
            raise ValueError("Invalid epochs, batch, or workers")
        if self.imgsz < 64 or self.imgsz > 2048 or self.imgsz % 32:
            raise ValueError("Image size must be a multiple of 32 between 64 and 2048")
        if not 0 <= self.patience <= 1000 or not 0 <= self.seed < 2**32:
            raise ValueError("Invalid patience or seed")
        if self.init_mode not in {"pretrained", "custom", "scratch", "resume"}:
            raise ValueError("Choose pretrained, custom, scratch, or resume initialization")
        if self.init_mode == "pretrained" and self.base_model_id not in {None, self.architecture}:
            raise ValueError("Installed base model must match the selected architecture")
        if self.init_mode == "custom" and not self.source_model_key:
            raise ValueError("Select a trusted custom model checkpoint")
        if self.init_mode == "resume" and not self.resume_run_key:
            raise ValueError("Select an interrupted training run")
        if self.optimizer not in {"auto", "SGD", "Adam", "AdamW", "Adamax", "NAdam", "RAdam", "RMSProp"}:
            raise ValueError("Unsupported optimizer")
        for name, value, lower, upper in (("lr0", self.lr0, 0, 1), ("weight_decay", self.weight_decay, 0, 1),
                                           ("momentum", self.momentum, 0, 1), ("warmup_epochs", self.warmup_epochs, 0, 100),
                                           ("mosaic", self.mosaic, 0, 1), ("mixup", self.mixup, 0, 1),
                                           ("degrees", self.degrees, 0, 180), ("fliplr", self.fliplr, 0, 1)):
            if not isinstance(value, (int, float)) or not lower <= value <= upper:
                raise ValueError(f"Invalid {name} setting")
        if not 0 <= self.freeze <= 200 or self.cache not in {"none", "ram", "disk"} or not -1 <= self.save_period <= 500:
            raise ValueError("Invalid freeze, cache, or checkpoint interval setting")

    def training_kwargs(self) -> dict:
        return {"epochs": self.epochs, "imgsz": self.imgsz, "batch": self.batch, "workers": self.workers,
                "amp": self.amp, "patience": self.patience, "seed": self.seed, "lr0": self.lr0,
                "optimizer": self.optimizer, "weight_decay": self.weight_decay, "momentum": self.momentum,
                "warmup_epochs": self.warmup_epochs, "mosaic": self.mosaic, "mixup": self.mixup,
                "degrees": self.degrees, "fliplr": self.fliplr, "freeze": self.freeze,
                "deterministic": self.deterministic, "cache": False if self.cache == "none" else self.cache,
                "save_period": self.save_period}

    @property
    def official_weights(self) -> str:
        return f"{self.architecture}.pt"

    def as_json(self) -> str:
        return json.dumps(asdict(self), default=str, ensure_ascii=False, indent=2)


def safe_run_name(value: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,79}", value):
        raise ValueError("Run name must use letters, digits, underscores, or hyphens")
    return value
