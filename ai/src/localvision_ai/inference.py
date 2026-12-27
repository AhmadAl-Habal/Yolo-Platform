"""Batch image inference with both pixel and normalized YOLO boxes."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from time import monotonic
from uuid import uuid4

from .artifacts import checksum, write_json
from .training import _device


def detection_record(class_id: int, name: str, confidence: float, xyxy: list[float], xywhn: list[float]) -> dict:
    if len(xyxy) != 4 or len(xywhn) != 4 or not 0 <= confidence <= 1 or any(not 0 <= value <= 1 for value in xywhn):
        raise ValueError("Invalid detection result")
    return {"classIndex": class_id, "className": name, "confidence": confidence,
            "boxPixelsXYXY": xyxy, "boxNormalizedXYWH": {"x": xywhn[0], "y": xywhn[1], "width": xywhn[2], "height": xywhn[3]}}


def infer(weights: Path, images: list[Path], output_root: Path, device: str = "cpu", confidence: float = 0.25, iou: float = 0.45, identifier_config: dict | None = None) -> Path:
    from PIL import Image
    from ultralytics import YOLO

    if not images or not 0 <= confidence <= 1 or not 0 <= iou <= 1:
        raise ValueError("Images and confidence/IoU in [0,1] are required")
    weights = weights.resolve(strict=True)
    sources = [image.resolve(strict=True) for image in images]
    destination = output_root.resolve() / f"inference-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}"
    destination.mkdir(parents=True, exist_ok=False)
    model = YOLO(str(weights))
    started = monotonic()
    records = []
    for result in model.predict(source=[str(source) for source in sources], device=_device(device), conf=confidence,
                                iou=iou, save=False, stream=True, verbose=False):
        boxes = []
        if result.boxes is not None:
            for index in range(len(result.boxes)):
                class_id = int(result.boxes.cls[index].item())
                boxes.append(detection_record(class_id, str(result.names[class_id]), float(result.boxes.conf[index].item()),
                                              [float(v) for v in result.boxes.xyxy[index].tolist()],
                                              [float(v) for v in result.boxes.xywhn[index].tolist()]))
        output_image = destination / f"{len(records):04d}-{Path(result.path).stem}.png"
        Image.fromarray(result.plot()[..., ::-1].copy()).save(output_image)
        record = {"source": str(Path(result.path).resolve()), "sourceSha256": checksum(Path(result.path)),
                        "width": int(result.orig_shape[1]), "height": int(result.orig_shape[0]),
                        "processingMilliseconds": sum(float(value) for value in result.speed.values()),
                        "detections": boxes, "annotatedImage": str(output_image)}
        if identifier_config:
            from .identifier import enrich_detections
            record["identifierObservations"] = enrich_detections(Image.fromarray(result.orig_img[..., ::-1].copy()), boxes, identifier_config["plateClasses"], identifier_config["vehicleClasses"])
        records.append(record)
    output = write_json(destination / "results.json", {"schemaVersion": 1, "model": str(weights), "device": device,
                        "images": records, "imageCount": len(records), "detectionCount": sum(len(item["detections"]) for item in records),
                        "durationSeconds": round(monotonic() - started, 2), "coordinateFormat": "YOLO normalized center xywh and pixel xyxy"})
    return output
