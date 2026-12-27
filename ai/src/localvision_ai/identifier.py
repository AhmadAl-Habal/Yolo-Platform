"""Opt-in local identifier recognition for inference jobs."""
from __future__ import annotations

import csv
import io
import math
import os
import shutil
import subprocess
import unicodedata
from functools import lru_cache
from typing import Any

from PIL import Image, ImageOps


def normalize_identifier(text: str, *, remove_spaces: bool = False, remove_hyphens: bool = False) -> str:
    value = unicodedata.normalize("NFKC", text).strip().casefold()
    if remove_spaces:
        value = "".join(value.split())
    if remove_hyphens:
        value = value.replace("-", "")
    return value


def crop_box(image: Image.Image, box: list[float]) -> Image.Image | None:
    if len(box) != 4 or any(not math.isfinite(v) for v in box):
        return None
    x1, y1, x2, y2 = box
    left, top = max(0, math.floor(x1)), max(0, math.floor(y1))
    right, bottom = min(image.width, math.ceil(x2)), min(image.height, math.ceil(y2))
    if right <= left or bottom <= top:
        return None
    return image.crop((left, top, right, bottom))


def associate_plate(plate: list[float], vehicles: list[list[float]], threshold: float = 0.8) -> dict[str, Any]:
    """Associate only if exactly one vehicle contains most of the plate area."""
    if len(plate) != 4 or any(not math.isfinite(v) for v in plate) or not 0 < threshold <= 1:
        return {"status": "invalid", "vehicleIndex": None}
    x1, y1, x2, y2 = plate
    area = (x2 - x1) * (y2 - y1)
    if x2 <= x1 or y2 <= y1:
        return {"status": "invalid", "vehicleIndex": None}
    candidates = []
    for index, box in enumerate(vehicles):
        if len(box) != 4 or any(not math.isfinite(v) for v in box) or box[2] <= box[0] or box[3] <= box[1]:
            continue
        overlap = max(0, min(x2, box[2]) - max(x1, box[0])) * max(0, min(y2, box[3]) - max(y1, box[1]))
        if overlap / area >= threshold:
            candidates.append(index)
    return {"status": "associated" if len(candidates) == 1 else "ambiguous" if candidates else "unmatched",
            "vehicleIndex": candidates[0] if len(candidates) == 1 else None}


def parse_tesseract_tsv(tsv: str) -> dict[str, Any]:
    words, confidences = [], []
    # Tesseract emits literal quote characters in text fields, without CSV quoting.
    for row in csv.DictReader(io.StringIO(tsv), delimiter="\t", quoting=csv.QUOTE_NONE):
        text = (row.get("text") or "").strip()
        try:
            confidence = float(row.get("conf") or "-1")
        except ValueError:
            continue
        if text and math.isfinite(confidence) and 0 <= confidence <= 100:
            words.append(text)
            confidences.append(confidence)
    return {"status": "recognized" if words else "unreadable", "text": " ".join(words),
            "confidence": sum(confidences) / len(confidences) / 100 if confidences else None}


def recognize_crop(image: Image.Image, *, executable: str = "tesseract", language: str = "eng") -> dict[str, Any]:
    """Run an installed Tesseract on an in-memory PNG; never invoke a shell."""
    if not shutil.which(executable):
        return {"status": "unavailable", "text": "", "confidence": None}
    if not language.isascii() or not language.isalnum() or len(language) > 16:
        raise ValueError("Invalid OCR language")
    data = io.BytesIO()
    image.save(data, format="PNG")
    try:
        result = subprocess.run([executable, "stdin", "stdout", "-l", language, "--psm", "7", "tsv"],
                                input=data.getvalue(), capture_output=True, timeout=20, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return {"status": "unavailable", "text": "", "confidence": None}
    if result.returncode != 0:
        return {"status": "unavailable", "text": "", "confidence": None}
    return parse_tesseract_tsv(result.stdout.decode("utf-8", errors="replace"))


@lru_cache(maxsize=1)
def _rapid_ocr():
    from rapidocr_onnxruntime import RapidOCR
    return RapidOCR()


def recognize_configured_crop(image: Image.Image, *, executable: str | None = None) -> dict[str, Any]:
    """Keep independent recognizer output so disagreement remains reviewable."""
    backend = os.environ.get("LOCALVISION_OCR_BACKEND", "tesseract").strip().lower()
    if backend == "tesseract":
        return recognize_crop(image, executable=executable or os.environ.get("LOCALVISION_TESSERACT", "tesseract"))
    if backend not in ("rapidocr", "consensus"):
        return {"status": "unavailable", "text": "", "confidence": None, "engine": backend}
    if backend == "rapidocr":
        return recognize_rapid_crop(image)
    regions: list = []
    rapid = recognize_rapid_crop(image, regions=regions)
    executable = executable or os.environ.get("LOCALVISION_TESSERACT", "tesseract")
    verification = recognize_crop(image, executable=executable)
    # Never replace a conflicting reading or pick the candidate closest to the first engine.
    if verification["status"] == "unreadable" and rapid["status"] == "recognized":
        fallback = _read_text_regions(image, regions, executable)
        if fallback:
            verification = {**fallback, "original": verification, "preparation": "rectified-words"}
    return {**rapid, "engine": "consensus", "verification": {**verification, "engine": "tesseract"}}


def _read_text_regions(image: Image.Image, regions: list, executable: str) -> dict | None:
    """Reuse geometry only. Tesseract must independently read every region."""
    if not 1 <= len(regions) <= 3:
        return None
    try:
        import cv2
        import numpy as np
    except ImportError:
        return None
    gray = cv2.cvtColor(np.asarray(image.convert("RGB")), cv2.COLOR_RGB2GRAY)
    readings = []
    for polygon in regions:
        points = np.float32(polygon)
        if points.shape != (4, 2) or not np.isfinite(points).all() or not cv2.isContourConvex(points):
            return None
        w, h = (int(np.linalg.norm(edge)) for edge in np.diff(points[:3], axis=0))
        if h < 8 or w < 8 or w > h * 14:
            return None
        width = round(w * (80 / h))
        if width < 16:
            return None
        target = np.float32([[0, 0], [width, 0], [width, 80], [0, 80]])
        transform = cv2.getPerspectiveTransform(points, target)
        word = cv2.warpPerspective(gray, transform, (width, 80), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        if np.median(word) < 128:
            word = 255 - word
        # Remove detector padding, then give the line recognizer a plain border.
        prepared = ImageOps.expand(ImageOps.autocontrast(Image.fromarray(word[6:-6, 4:-4])), 16, 255)
        reading = recognize_crop(prepared, executable=executable)
        if reading["status"] != "recognized" or not reading.get("confidence"):
            return None
        readings.append(reading)
    return {"status": "recognized", "text": " ".join(r["text"] for r in readings),
            "confidence": min(r["confidence"] for r in readings), "words": readings}


def recognize_rapid_crop(image: Image.Image, *, regions: list | None = None) -> dict[str, Any]:
    """RapidOCR scores are not probabilities of an exact identifier."""
    try:
        import numpy as np
        rows, _ = _rapid_ocr()(np.asarray(image.convert("RGB"))[:, :, ::-1].copy())
        words = [(str(row[1]).strip(), float(row[2])) for row in rows or [] if len(row) >= 3]
        words = [(text, score) for text, score in words if text and math.isfinite(score) and 0 <= score <= 1]
        if regions is not None and words and len(words) == len(rows) and min(score for _, score in words) >= 0.7:
            regions.extend(row[0] for row in rows)
        return {"status": "recognized" if words else "unreadable", "text": " ".join(text for text, _ in words),
                "confidence": sum(score for _, score in words) / len(words) if words else None, "engine": "rapidocr"}
    except (ImportError, OSError, ValueError, RuntimeError, TypeError):
        return {"status": "unavailable", "text": "", "confidence": None, "engine": "rapidocr"}


def enrich_detections(image: Image.Image, detections: list[dict], plate_classes: list[str], vehicle_classes: list[str], *, executable: str | None = None) -> list[dict]:
    """Return identifier observations without modifying the detector's prediction records."""
    vehicles = [(index, detection) for index, detection in enumerate(detections) if detection.get("className") in vehicle_classes]
    observations = []
    for index, detection in enumerate(detections):
        if detection.get("className") not in plate_classes:
            continue
        box = detection.get("boxPixelsXYXY", [])
        crop = crop_box(image, box)
        ocr = recognize_configured_crop(crop, executable=executable) if crop else {"status": "invalid-crop", "text": "", "confidence": None}
        association = associate_plate(box, [item[1].get("boxPixelsXYXY", []) for item in vehicles])
        position = association["vehicleIndex"]
        association["vehicleIndex"] = vehicles[position][0] if position is not None else None
        observations.append({"detectionIndex": index, "ocr": ocr, "normalizedIdentifier": normalize_identifier(ocr["text"]), "association": association, "vehicleDetectionIndices": [item[0] for item in vehicles]})
    return observations
