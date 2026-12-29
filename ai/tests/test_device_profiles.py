import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from packaging.requirements import Requirement
from PIL import Image

from localvision_ai import api, api_worker, hardware
from localvision_ai.datasets import load_dataset


def test_profiles_are_mutually_exclusive():
    for profile, expected, other in (("cuda", "cu128", "cpu"), ("cpu", "cpu", "cu128")):
        lines = (Path(__file__).parents[1] / "requirements" / f"{profile}.txt").read_text().splitlines()
        for name, version in (("torch", "2.7.1"), ("torchvision", "0.22.1")):
            spec = Requirement(next(line for line in lines if line.startswith(name + "=="))).specifier
            assert version + "+" + expected in spec
            assert version + "+" + other not in spec


def test_cuda_requires_working_tensor_execution():
    torch = SimpleNamespace(version=SimpleNamespace(cuda=None), cuda=SimpleNamespace(is_available=lambda: True))
    assert hardware.probe_cuda(torch)["issue"] == "CPU_ONLY"
    torch.version.cuda = "12.8"

    def fail(*args, **kwargs):
        raise RuntimeError("driver failure")

    torch.ones = fail
    assert hardware.probe_cuda(torch)["issue"] == "CUDA_EXECUTION_FAILED"
    torch.cuda.is_available = lambda: False
    assert hardware.probe_cuda(torch)["issue"] == "CUDA_UNAVAILABLE"


def test_missing_ocr_dependencies(monkeypatch, tmp_path):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "consensus")
    monkeypatch.setenv("LOCALVISION_TESSERACT", str(tmp_path / "absent"))
    monkeypatch.setattr(hardware.importlib.util, "find_spec", lambda _: None)
    assert hardware.ocr_status()["ocrIssues"] == ["TESSERACT_MISSING", "RAPIDOCR_MISSING"]


def test_worker_reports_out_of_memory_without_leaking_details(monkeypatch, tmp_path):
    (tmp_path / "spec.json").write_text(json.dumps({"configuration": {
        "data": ".", "storage_root": ".", "runs_root": ".", "device": "cuda"}}))
    state = {"type": "training", "pid": 1, "runDirectory": "test"}
    monkeypatch.setattr(api_worker, "job_dir", lambda _: tmp_path)
    monkeypatch.setattr(api_worker, "read_job", lambda _: state.copy())
    monkeypatch.setattr(api_worker, "write_job", lambda _, status: state.update(status))

    def fail(*args, **kwargs):
        raise RuntimeError("CUDA out of memory. Private diagnostics")

    monkeypatch.setattr(api_worker, "train", fail)
    with pytest.raises(RuntimeError, match="CUDA out of memory"):
        api_worker.run("fixture")
    assert state["state"] == "failed"
    assert state["error"] == "CUDA_OUT_OF_MEMORY"


def test_device_preflight_and_portable_split_paths(monkeypatch, tmp_path):
    root = tmp_path / "datasets" / "fixture"
    for split, color in (("train", "blue"), ("valid", "red")):
        image = root / split / "images" / "صورة.png"
        image.parent.mkdir(parents=True)
        Image.new("RGB", (8, 8), color).save(image)
        label = root / split / "labels" / "صورة.txt"
        label.parent.mkdir()
        label.write_text("0 0.5 0.5 0.5 0.5\n")
    yaml = root / "data.yaml"
    yaml.write_text("train: ..\\train\\images\nval: valid\\images\nnames: [vehicle]\n")
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "RUNS", tmp_path / "runs")
    request = api.TrainRequest(jobId="test", projectId="p", datasetVersionId="d", datasetKey="fixture",
                               configuration={"device": "cuda", "init_mode": "scratch", "architecture": "yolo11n",
                                              "imgsz": 320, "batch": 1, "workers": 0})
    monkeypatch.setattr(api, "cuda_status", lambda: {"cuda_available": False, "issue": "CPU_ONLY"})
    failed = api.training_preflight(request)
    assert not failed["ready"] and "CPU_ONLY" in failed["errorCodes"]
    monkeypatch.setattr(api, "cuda_status", lambda: {"cuda_available": True, "memoryBytes": 2 * 1024**3})
    passed = api.training_preflight(request)
    assert passed["ready"] and "GPU_MEMORY_RISK" in passed["warningCodes"]
    yaml.write_text("train: ..\\..\\train\\images\nval: valid\\images\nnames: [vehicle]\n")
    with pytest.raises(ValueError, match="Unsafe"):
        load_dataset(yaml, tmp_path)
