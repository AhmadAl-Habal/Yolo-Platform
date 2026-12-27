import os
import shutil
from pathlib import Path

import pytest
from PIL import Image, ImageDraw, ImageFont

from localvision_ai.identifier import associate_plate, crop_box, normalize_identifier, parse_tesseract_tsv, recognize_crop
from localvision_ai import identifier


def test_crop_clamps_and_rejects_invalid():
    image = Image.new("RGB", (100, 50))
    assert crop_box(image, [-5, 10, 20, 60]).size == (20, 40)
    assert crop_box(image, [101, 0, 120, 20]) is None
    assert crop_box(image, [0, 0, float("nan"), 1]) is None


def test_association_requires_one_candidate():
    plate = [10, 10, 20, 20]
    assert associate_plate(plate, [[0, 0, 30, 30], [40, 0, 80, 30]]) == {"status": "associated", "vehicleIndex": 0}
    assert associate_plate(plate, [[0, 0, 30, 30], [5, 5, 25, 25]])["status"] == "ambiguous"
    assert associate_plate(plate, [[30, 30, 40, 40]])["status"] == "unmatched"
    assert associate_plate(plate, [])["status"] == "unmatched"


def test_tsv_and_normalization():
    result = parse_tesseract_tsv("text\tconf\nAB-12\t80\nXYZ\t60\n\t-1\n")
    assert result == {"status": "recognized", "text": "AB-12 XYZ", "confidence": 0.7}
    assert normalize_identifier(result["text"], remove_spaces=True, remove_hyphens=True) == "ab12xyz"
    assert parse_tesseract_tsv("text\tconf\n\t-1\n")["status"] == "unreadable"
    assert recognize_crop(Image.new("RGB", (2, 2)), executable="localvision-nonexistent-ocr")["status"] == "unavailable"


def test_tesseract_literal_quotes_do_not_consume_following_rows():
    result = parse_tesseract_tsv('text\tconf\n"ABC\t80\nDEF\t60\n')
    assert result == {"status": "recognized", "text": '"ABC DEF', "confidence": 0.7}


def test_fixture_detection_to_ocr_and_association(monkeypatch):
    monkeypatch.setattr(identifier, "recognize_crop", lambda image, **kwargs: {"status": "recognized", "text": "ABC 123", "confidence": 0.9})
    detections = [
        {"className": "car", "boxPixelsXYXY": [0, 0, 50, 50]},
        {"className": "car", "boxPixelsXYXY": [50, 0, 100, 50]},
        {"className": "plate", "boxPixelsXYXY": [10, 30, 30, 40]},
        {"className": "plate", "boxPixelsXYXY": [45, 30, 55, 40]},
    ]
    original = [dict(item) for item in detections]
    observations = identifier.enrich_detections(Image.new("RGB", (100, 50)), detections, ["plate"], ["car"])
    assert observations[0]["association"] == {"status": "associated", "vehicleIndex": 0}
    assert observations[0]["normalizedIdentifier"] == "abc 123"
    assert observations[1]["association"]["status"] == "unmatched"
    assert detections == original


def test_fixture_ocr_unavailable(monkeypatch):
    monkeypatch.setattr(identifier, "recognize_crop", lambda image, **kwargs: {"status": "unavailable", "text": "", "confidence": None})
    detections = [{"className": "plate", "boxPixelsXYXY": [0, 0, 10, 10]}]
    assert identifier.enrich_detections(Image.new("RGB", (10, 10)), detections, ["plate"], ["car"])[0]["ocr"]["status"] == "unavailable"


def test_experimental_rapidocr_preserves_score_and_does_not_guess(monkeypatch):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "rapidocr")
    monkeypatch.setattr(identifier, "_rapid_ocr", lambda: lambda image: ([[[], "ABC", 0.9], [[], "123", 0.7]], None))
    result = identifier.recognize_configured_crop(Image.new("RGB", (20, 10)))
    assert result == {"status": "recognized", "text": "ABC 123", "confidence": 0.8, "engine": "rapidocr"}


def test_unknown_ocr_backend_is_unavailable(monkeypatch):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "unknown")
    assert identifier.recognize_configured_crop(Image.new("RGB", (10, 10)))["status"] == "unavailable"


def test_consensus_keeps_both_independent_results(monkeypatch):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "consensus")
    monkeypatch.setattr(identifier, "recognize_rapid_crop", lambda image, **kwargs: {"status": "recognized", "text": "ABC123", "confidence": 0.9, "engine": "rapidocr"})
    monkeypatch.setattr(identifier, "recognize_crop", lambda image, **kwargs: {"status": "recognized", "text": "ABX123", "confidence": 0.8})
    result = identifier.recognize_configured_crop(Image.new("RGB", (10, 10)))
    assert result["engine"] == "consensus"
    assert result["text"] == "ABC123"
    assert result["verification"] == {"status": "recognized", "text": "ABX123", "confidence": 0.8, "engine": "tesseract"}


def test_real_tesseract_with_fictional_plate_fixture():
    executable = os.environ.get("LOCALVISION_TESSERACT", "tesseract")
    if not shutil.which(executable):
        pytest.skip("Tesseract executable unavailable")
    fonts = [Path("C:/Windows/Fonts/arialbd.ttf"), Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")]
    font = next((path for path in fonts if path.is_file()), None)
    if not font:
        pytest.skip("A suitable fixture font is unavailable")
    image = Image.new("RGB", (800, 300), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((120, 100, 680, 200), outline="black", width=3)
    draw.text((145, 110), "ABC1234", font=ImageFont.truetype(str(font), 72), fill="black")
    detections = [{"className": "vehicle", "boxPixelsXYXY": [30, 25, 770, 275]}, {"className": "plate", "boxPixelsXYXY": [120, 100, 680, 200]}]
    result = identifier.enrich_detections(image, detections, ["plate"], ["vehicle"], executable=executable)[0]
    assert result["ocr"]["status"] == "recognized"
    assert result["normalizedIdentifier"] == "abc1234"
    assert result["association"] == {"status": "associated", "vehicleIndex": 0}
