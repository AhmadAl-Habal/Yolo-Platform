from __future__ import annotations

import json
import sys
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest

from localvision_ai import api
from PIL import Image


def test_identifier_ocr_endpoint_requires_token_and_safe_image(monkeypatch, tmp_path):
    from localvision_ai import identifier
    monkeypatch.setenv("AI_ENGINE_TOKEN", "z" * 48)
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    monkeypatch.setattr(identifier, "recognize_crop", lambda image, **kwargs: {"status": "recognized", "text": "ABC1234", "confidence": 0.9})
    (tmp_path / "images" / "fixture").mkdir(parents=True)
    Image.new("RGB", (100, 100), "white").save(tmp_path / "images" / "fixture" / "plate.png")
    with TestClient(api.app) as client:
        body = {"imageKey": "fixture/plate.png", "box": [10, 10, 60, 30]}
        assert client.post("/identifier/ocr", json=body).status_code == 401
        assert client.post("/identifier/ocr", json=body, headers={"x-localvision-token": "z" * 48}).json()["text"] == "ABC1234"
        assert client.post("/identifier/ocr", json={**body, "imageKey": "../escape"}, headers={"x-localvision-token": "z" * 48}).status_code == 400


def test_engine_auth_health_and_storage_boundaries(monkeypatch, tmp_path):
    monkeypatch.setenv("AI_ENGINE_TOKEN", "a" * 48)
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    with TestClient(api.app) as client:
        assert client.get("/health").status_code == 401
        assert client.get("/health", headers={"x-localvision-token": "bad"}).status_code == 401
        response = client.get("/health", headers={"x-localvision-token": "a" * 48})
        assert response.status_code == 200
        assert response.json()["status"] == "ready"
        assert client.get("/system").status_code == 401
        system = client.get("/system", headers={"x-localvision-token": "a" * 48})
        assert system.status_code == 200
        assert system.json()["python"] and system.json()["torch"]
        assert client.get("/jobs/unknown", headers={"x-localvision-token": "a" * 48}).status_code == 404
        assert client.post("/datasets/validate", json={"datasetKey": "../escape"},
                           headers={"x-localvision-token": "a" * 48}).status_code == 400
    with pytest.raises(ValueError):
        api.area_path("models", "../secret.pt")
    with pytest.raises(ValueError):
        api.area_path("models", "project/../../secret.pt")


def test_interrupted_job_reconciliation(monkeypatch, tmp_path):
    monkeypatch.setenv("AI_ENGINE_TOKEN", "b" * 48)
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    directory = tmp_path / "engine-jobs" / "orphan-job"
    directory.mkdir(parents=True)
    (directory / "status.json").write_text(json.dumps({"id": "orphan-job", "state": "running",
                                                        "progress": 40, "pid": 99999999}), encoding="utf-8")
    with TestClient(api.app) as client:
        response = client.get("/jobs/orphan-job", headers={"x-localvision-token": "b" * 48})
        assert response.status_code == 200
        assert response.json()["state"] == "interrupted"


def test_abandoned_queued_job_is_interrupted(monkeypatch, tmp_path):
    monkeypatch.setenv("AI_ENGINE_TOKEN", "c" * 48)
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    directory = tmp_path / "engine-jobs" / "abandoned-job"
    directory.mkdir(parents=True)
    (directory / "status.json").write_text(json.dumps({"id": "abandoned-job", "state": "queued",
                                                        "progress": 0, "createdAt": "2020-01-01T00:00:00+00:00"}), encoding="utf-8")
    with TestClient(api.app) as client:
        response = client.get("/jobs/abandoned-job", headers={"x-localvision-token": "c" * 48})
        assert response.status_code == 200
        assert response.json()["state"] == "interrupted"


def test_model_validation_rejects_wrong_ordered_mapping(monkeypatch, tmp_path):
    monkeypatch.setattr(api, "trusted_model", lambda _key: (tmp_path / "model.pt", {
        "classMapping": [{"index": 0, "name": "forklift"}], "sha256": "a" * 64,
        "architecture": "yolo11n"}))
    monkeypatch.setitem(sys.modules, "ultralytics", SimpleNamespace(YOLO=lambda _path: SimpleNamespace(
        names={0: "helmet"}, task="detect")))
    from fastapi import HTTPException
    with pytest.raises(HTTPException, match="class names do not match"):
        api.validate_model({"modelKey": "project/model.pt"})
