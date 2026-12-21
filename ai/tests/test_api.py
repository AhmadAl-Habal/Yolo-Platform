from __future__ import annotations

import json

from fastapi.testclient import TestClient
import pytest

from localvision_ai import api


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
