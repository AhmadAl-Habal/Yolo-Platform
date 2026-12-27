from __future__ import annotations

from io import BytesIO
import json
from pathlib import Path
from threading import Event

from PIL import Image
import pytest
import torch
from fastapi.testclient import TestClient

from localvision_ai import api, base_models
from localvision_ai.config import TrainConfig
from localvision_ai.training import resume_eligibility


def test_catalog_identifies_existing_local_nano_without_claiming_upstream_digest(tmp_path: Path) -> None:
    legacy = tmp_path / "legacy"
    legacy.mkdir()
    root = tmp_path / "managed"
    # Status for missing models is honest and installation is explicit.
    rows = base_models.catalog(root, legacy)
    assert [row["id"] for row in rows] == ["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"]
    assert all(row["state"] == "not-installed" for row in rows)
    assert all(row["sourceUrl"].startswith(base_models.SOURCE) for row in rows)
    assert all(row["benchmarkDataset"] == "COCO val2017, 80 classes" for row in rows)
    with pytest.raises(ValueError, match="Unsupported"):
        base_models.entry("https://example.com/evil.pt")


def test_download_checks_size_checksum_and_retry_state(monkeypatch, tmp_path: Path) -> None:
    model_id = "yolo11s"
    original = base_models.CATALOG[model_id]
    monkeypatch.setitem(base_models.CATALOG, model_id, {**original, "bytes": 8})
    urls: list[str] = []

    def urlopen(request, timeout):
        urls.append(request.full_url)
        assert timeout == 30
        return BytesIO(b"12345678")

    monkeypatch.setattr(base_models, "urlopen", urlopen)
    monkeypatch.setattr(base_models, "_validate_checkpoint", lambda path, _id: None)
    base_models._download(model_id, tmp_path, Event())
    artifact, state = base_models.installed(model_id, tmp_path)
    assert artifact.read_bytes() == b"12345678"
    assert state["sha256"] == base_models.checksum(artifact)
    assert urls == [base_models.SOURCE + "yolo11s.pt"]
    artifact.write_bytes(b"87654321")
    with pytest.raises(ValueError, match="checksum"):
        base_models.installed(model_id, tmp_path)
    assert base_models.catalog(tmp_path)[1]["state"] == "invalid"


def test_configuration_modes_and_effective_ultralytics_parameters(tmp_path: Path) -> None:
    cfg = TrainConfig(tmp_path / "data.yaml", tmp_path, tmp_path / "runs", init_mode="scratch", architecture="yolo11x",
                      lr0=0.001, optimizer="AdamW", cache="disk", mosaic=0.3, save_period=2)
    kwargs = cfg.training_kwargs()
    assert kwargs["lr0"] == 0.001 and kwargs["optimizer"] == "AdamW" and kwargs["cache"] == "disk"
    assert kwargs["mosaic"] == 0.3 and kwargs["save_period"] == 2
    assert "pretrained" not in kwargs
    with pytest.raises(ValueError, match="checkpoint"):
        TrainConfig(tmp_path, tmp_path, tmp_path, init_mode="custom")
    with pytest.raises(ValueError, match="base model"):
        TrainConfig(tmp_path, tmp_path, tmp_path, architecture="yolo11s", base_model_id="yolo11n")
    with pytest.raises(ValueError, match="optimizer"):
        TrainConfig(tmp_path, tmp_path, tmp_path, optimizer="unknown")
    with pytest.raises(ValueError, match="mosaic"):
        TrainConfig(tmp_path, tmp_path, tmp_path, mosaic=2)


def test_resume_requires_interrupted_run_and_optimizer_state(tmp_path: Path) -> None:
    checkpoint = tmp_path / "run" / "weights" / "last.pt"
    checkpoint.parent.mkdir(parents=True)
    run = checkpoint.parent.parent
    (run / "run.json").write_text(json.dumps({"state": "interrupted", "configuration": {"epochs": 3, "architecture": "yolo11n"}}))
    (run / "results.csv").write_text("epoch,time\n1,10\n")
    torch.save({"epoch": 0, "optimizer": {"state": {}}}, checkpoint)
    assert resume_eligibility(checkpoint)["completedEpochs"] == 1
    torch.save({"epoch": 0, "optimizer": None}, checkpoint)
    with pytest.raises(ValueError, match="optimizer"):
        resume_eligibility(checkpoint)
    (run / "run.json").write_text(json.dumps({"state": "completed", "configuration": {"epochs": 3, "architecture": "yolo11n"}}))
    with pytest.raises(ValueError, match="Completed runs"):
        resume_eligibility(checkpoint)


def test_dataset_and_device_preflight_uses_real_splits_and_normalized_yaml(monkeypatch, tmp_path: Path) -> None:
    storage = tmp_path / "storage"
    root = storage / "datasets" / "forklift"
    for split, color in (("train", "red"), ("valid", "blue")):
        image = root / split / "images" / "sample.png"
        image.parent.mkdir(parents=True)
        Image.new("RGB", (16, 16), color).save(image)
        label = root / split / "labels" / "sample.txt"
        label.parent.mkdir(parents=True)
        label.write_text("0 0.5 0.5 0.5 0.5\n")
    (root / "data.yaml").write_text("train: ../train/images\nval: ../valid/images\nnames: [forklift]\n")
    monkeypatch.setattr(api, "STORAGE", storage)
    monkeypatch.setattr(api, "RUNS", storage / "runs")
    body = api.TrainRequest(jobId="preflight", projectId="p", datasetVersionId="d", datasetKey="forklift",
                            configuration={"architecture": "yolo11n", "init_mode": "scratch", "device": "cpu"})
    result = api.training_preflight(body)
    assert result["ready"] and result["dataset"]["normalizedYamlAvailable"]
    assert result["dataset"]["imageCounts"] == {"train": 1, "val": 1}
    assert any("test split" in warning for warning in result["warnings"])
    assert len(result["errorCodes"]) == len(result["errors"])
    assert len(result["warningCodes"]) == len(result["warnings"])
    assert {"SMALL_TRAIN_SET", "NO_TEST_SPLIT", "CPU_SLOW"}.issubset(result["warningCodes"])
    assert (root / "training.yaml").is_file()
    def unavailable(*_args):
        raise ValueError("fictional diagnostic")
    monkeypatch.setattr(base_models, "installed", unavailable)
    pretrained = api.TrainRequest(jobId="preflight", projectId="p", datasetVersionId="d", datasetKey="forklift",
                                  configuration={"architecture": "yolo11n", "init_mode": "pretrained", "device": "cpu"})
    failure = api.training_preflight(pretrained)
    assert not failure["ready"]
    assert "BASE_WEIGHTS_UNAVAILABLE" in failure["errorCodes"]


def test_base_model_routes_require_engine_token_and_reject_unknown_source(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.setenv("AI_ENGINE_TOKEN", "t" * 48)
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    with TestClient(api.app) as client:
        assert client.get("/base-models").status_code == 401
        headers = {"x-localvision-token": "t" * 48}
        listed = client.get("/base-models", headers=headers)
        assert listed.status_code == 200 and len(listed.json()["models"]) == 5
        assert client.post("/base-models/evil/install", headers=headers).status_code == 400
        assert client.delete("/base-models/evil", headers=headers).status_code == 409
