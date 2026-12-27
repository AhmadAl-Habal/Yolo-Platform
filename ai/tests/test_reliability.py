"""Regression coverage for durable jobs, true resume and opt-in OCR consensus."""
import json
from types import SimpleNamespace

from fastapi import HTTPException
from PIL import Image
import pytest
import torch

from localvision_ai import api, identifier, training
from localvision_ai.artifacts import write_json


@pytest.fixture
def isolated(monkeypatch, tmp_path):
    monkeypatch.setattr(api, "STORAGE", tmp_path)
    monkeypatch.setattr(api, "JOBS", tmp_path / "engine-jobs")
    monkeypatch.setattr(api, "process_alive", lambda _: False)
    return tmp_path


def test_dead_worker_and_cancel_reconcile_only_unfinished_training(isolated):
    run = isolated / "runs/job-example"
    write_json(run / "run.json", {"state": "running", "configuration": {"epochs": 5}})
    write_json(run / "progress.json", {"epoch": 2, "progress": 40, "elapsedSeconds": 7})
    (run / "results.csv").write_text("epoch,time\n1,2\n2,4\n")
    status = {"id": "example", "type": "training", "state": "running", "pid": 9999,
              "runDirectory": run.name, "epochs": 5, "progress": 0}
    api.write_job("example", status)
    api.reconcile()
    ended = api.read_job("example")
    assert (ended["state"], ended["progress"], ended["epoch"]) == ("interrupted", 40, 2)
    record = json.loads((run / "run.json").read_text())
    assert (record["state"], record["durationSeconds"], record["epochsCompleted"]) == ("interrupted", 7, 2)
    with pytest.raises(HTTPException) as exc:
        api.job_results("example")
    assert exc.value.status_code == 409
    write_json(run / "run.json", {"state": "completed"})
    api.write_job("example", status)
    api.finish_stopped_worker(status, "cancelled", None)
    assert api.read_job("example")["state"] == "cancelled"
    assert json.loads((run / "run.json").read_text())["state"] == "completed"


@pytest.mark.parametrize("terminal", ["completed", "cancelled", "failed"])
def test_pid_exit_does_not_clobber_newer_terminal_result(isolated, terminal):
    stale = {"id": "race", "state": "running", "pid": 1234}
    current = {**stale, "state": terminal, "progress": 100 if terminal == "completed" else 42}
    api.write_job("race", current)
    assert api.refresh(stale) == current
    assert api.read_job("race") == current


def test_same_job_id_requires_same_request(isolated):
    write_json(api.job_dir("old") / "spec.json", {"device": "cpu"})
    api.write_job("old", {"state": "completed", "id": "old"})
    assert api.submit("old", "inference", {"device": "cpu"}, "cpu")["state"] == "completed"
    with pytest.raises(HTTPException) as exc:
        api.submit("old", "inference", {"device": "cuda"}, "cuda")
    assert exc.value.status_code == 409


def test_duplicate_inputs_rejected_before_worker(isolated):
    for ids, keys in [(["i", "i"], ["a", "b"]), (["i", "j"], ["a", "a"])]:
        request = api.InferRequest(jobId="duplicate", projectId="qa", modelId="m", modelKey="qa/test.pt",
                                   imageIds=ids, imageKeys=keys, confidence=.25, iou=.45)
        with pytest.raises(HTTPException, match="only once"):
            api.inference_job(request)
        assert not api.job_dir("duplicate").exists()


def test_checkpoint_must_match_csv_and_original_run(tmp_path):
    path = tmp_path / "weights/last.pt"
    path.parent.mkdir()
    write_json(tmp_path / "run.json", {"state": "interrupted", "configuration": {"epochs": 5, "architecture": "yolo11n"}})
    (tmp_path / "results.csv").write_text("epoch,time\n1,1\n2,2\n")
    torch.save({"optimizer": {"state": {}}, "epoch": 0}, path)
    with pytest.raises(ValueError, match="history"):
        training.resume_eligibility(path)
    torch.save({"optimizer": {"state": {}}, "epoch": 1, "train_args": {"save_dir": "another-run"}}, path)
    with pytest.raises(ValueError, match="another run"):
        training.resume_eligibility(path)
    path.write_bytes(b"PK")
    with pytest.raises(ValueError, match="Incomplete resume"):
        training.resume_eligibility(path)


def test_restored_state_rejects_restart_missing_optimizer_or_wrong_scheduler():
    expected = {"completedEpochs": 2, "epochs": 5, "optimizerEntries": 1}
    trainer = SimpleNamespace(start_epoch=2, epochs=5, optimizer=SimpleNamespace(state={1: {}}),
                              scheduler=SimpleNamespace(last_epoch=1))
    assert training.restored_state(trainer, expected)["startEpoch"] == 3
    trainer.optimizer.state.clear()
    with pytest.raises(RuntimeError, match="optimizer"):
        training.restored_state(trainer, expected)
    trainer.scheduler.last_epoch = 0
    with pytest.raises(RuntimeError, match="scheduler"):
        training.restored_state(trainer, expected)
    trainer.start_epoch = 0
    with pytest.raises(RuntimeError, match="checkpoint epoch"):
        training.restored_state(trainer, expected)


@pytest.mark.parametrize("partial", [True, False])
def test_consensus_requires_every_region_and_uses_weakest_score(monkeypatch, partial):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "consensus")
    boxes = [[[[x, 0], [x + 35, 0], [x + 35, 16], [x, 16]], text, .99] for x, text in [(0, "QA"), (40, "123")]]
    monkeypatch.setattr(identifier, "_rapid_ocr", lambda: lambda image: (boxes, None))
    empty = {"status": "unreadable", "text": "", "confidence": None}
    outputs = iter([empty, {"status": "recognized", "text": "QA", "confidence": .99},
                    empty if partial else {"status": "recognized", "text": "123", "confidence": .71}])
    monkeypatch.setattr(identifier, "recognize_crop", lambda *args, **kwargs: next(outputs))
    result = identifier.recognize_configured_crop(Image.new("RGB", (80, 20)))
    assert result["text"] == "QA 123"
    second = result["verification"]
    if partial:
        assert second["status"] == "unreadable" and second["text"] == ""
    else:
        assert (second["text"], second["confidence"]) == ("QA 123", .71)
        assert second["original"]["status"] == "unreadable"


def test_high_confidence_conflict_never_replaced(monkeypatch):
    monkeypatch.setenv("LOCALVISION_OCR_BACKEND", "consensus")
    monkeypatch.setattr(identifier, "recognize_rapid_crop", lambda *a, **k: {"status": "recognized", "text": "AX123", "confidence": .99})
    monkeypatch.setattr(identifier, "recognize_crop", lambda *a, **k: {"status": "recognized", "text": "AY123", "confidence": .98})
    monkeypatch.setattr(identifier, "_read_text_regions", lambda *a: pytest.fail("conflict must be reviewed"))
    assert identifier.recognize_configured_crop(Image.new("RGB", (80, 20)))["verification"]["text"] == "AY123"
