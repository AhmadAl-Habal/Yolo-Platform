"""Authenticated localhost API. The application owns identities and SQLite; this service owns computation."""

from __future__ import annotations

from datetime import datetime, timezone
from contextlib import asynccontextmanager
from hashlib import sha256
import hmac
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from threading import Lock
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .artifacts import checksum, training_history, write_json
from .config import TrainConfig
from .datasets import load_dataset, write_training_yaml

VERSION = "0.3.0"
ROOT = Path(__file__).resolve().parents[3]
STORAGE = (ROOT / os.environ.get("STORAGE_ROOT", "storage/files")).resolve()
JOBS = STORAGE / "engine-jobs"
RUNS = STORAGE / "runs"
LOCK = Lock()
KEY_PART = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$")
JOB_ID = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$")


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def authorized(x_localvision_token: str | None = Header(default=None)) -> None:
    secret = os.environ.get("AI_ENGINE_TOKEN", "")
    if len(secret) < 32 or not x_localvision_token or not hmac.compare_digest(secret, x_localvision_token):
        raise HTTPException(401, "Engine credential required")


def area_path(area: str, key: str) -> Path:
    if area not in {"datasets", "models", "images", "runs", "analysis", "engine-jobs"}:
        raise ValueError("Unsupported storage area")
    parts = key.replace("\\", "/").split("/")
    if not parts or any(not KEY_PART.fullmatch(part) or part in {".", ".."} for part in parts):
        raise ValueError("Unsafe storage key")
    base = (STORAGE / area).resolve()
    result = (base.joinpath(*parts)).resolve()
    if not result.is_relative_to(base):
        raise ValueError("Storage key escapes its area")
    return result


def job_dir(job_id: str) -> Path:
    if not JOB_ID.fullmatch(job_id):
        raise ValueError("Invalid job identifier")
    return area_path("engine-jobs", job_id)


def read_job(job_id: str) -> dict:
    path = job_dir(job_id) / "status.json"
    if not path.is_file():
        raise HTTPException(404, "Job not found")
    return json.loads(path.read_text(encoding="utf-8"))


def write_job(job_id: str, status: dict) -> None:
    write_json(job_dir(job_id) / "status.json", status)


def trusted_model(key: str) -> tuple[Path, dict]:
    artifact = area_path("models", key)
    manifest_path = artifact.with_suffix(artifact.suffix + ".manifest.json")
    if not artifact.is_file() or not manifest_path.is_file():
        raise ValueError("Registered model artifact or manifest is missing")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("format") != "PYTORCH" or manifest.get("sha256") != checksum(artifact):
        raise ValueError("Registered model checksum or format is invalid")
    if not manifest.get("classMapping"):
        raise ValueError("Registered model has no class mapping")
    return artifact, manifest


class TrainRequest(BaseModel):
    jobId: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$")
    projectId: str
    datasetVersionId: str
    datasetKey: str
    configuration: dict


class InferRequest(BaseModel):
    jobId: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$")
    projectId: str
    modelId: str
    modelKey: str
    imageIds: list[str] = Field(min_length=1, max_length=100)
    imageKeys: list[str] = Field(min_length=1, max_length=100)
    confidence: float = Field(ge=0, le=1)
    iou: float = Field(ge=0, le=1)
    device: Literal["cpu", "cuda"] = "cpu"


def process_alive(status: dict) -> bool:
    import psutil

    pid = status.get("pid")
    if not isinstance(pid, int):
        return False
    try:
        process = psutil.Process(pid)
        command = " ".join(process.cmdline())
        return process.is_running() and "localvision_ai.api_worker" in command and status["id"] in command
    except (psutil.NoSuchProcess, psutil.AccessDenied):
        return False


def refresh(status: dict) -> dict:
    if status["state"] not in {"queued", "running"}:
        return status
    if not status.get("pid"):
        created = datetime.fromisoformat(status["createdAt"])
        if (datetime.now(timezone.utc) - created).total_seconds() > 30:
            status.update(state="interrupted", error="Worker never started", finishedAt=now())
            write_job(status["id"], status)
            return status
    run = status.get("runDirectory")
    if run:
        progress_file = area_path("runs", run) / "progress.json"
        if progress_file.is_file():
            progress = json.loads(progress_file.read_text(encoding="utf-8"))
            status["progress"] = min(99, float(progress.get("progress", 0)))
            status["epoch"] = progress.get("epoch")
            status["elapsedSeconds"] = progress.get("elapsedSeconds")
        history = training_history(area_path("runs", run) / "results.csv")
        if history:
            status["latestMetrics"] = history[-1]
            if len(history) > 1:
                elapsed = history[-1].get("time", 0)
                remaining = max(0, (status.get("epochs", 0) - len(history)) * elapsed / len(history))
                status["estimatedRemainingSeconds"] = round(remaining, 1)
    if status["state"] in {"queued", "running"} and status.get("pid") and not process_alive(status):
        status.update(state="interrupted", error="Worker stopped before completing the job", finishedAt=now())
        write_job(status["id"], status)
    return status


def submit(job_id: str, kind: str, spec: dict, device: str, run: str | None = None) -> dict:
    with LOCK:
        directory = job_dir(job_id)
        if directory.exists():
            return refresh(read_job(job_id))
        JOBS.mkdir(parents=True, exist_ok=True)
        for path in JOBS.glob("*/status.json"):
            existing = refresh(json.loads(path.read_text(encoding="utf-8")))
            if device == "cuda" and existing.get("device") == "cuda" and existing["state"] in {"queued", "running"}:
                raise HTTPException(409, "A CUDA job is already active")
        directory.mkdir(exist_ok=False)
        write_json(directory / "spec.json", spec)
        status = {"id": job_id, "type": kind, "state": "queued", "progress": 0, "device": device,
                  "createdAt": now(), "runDirectory": run, "epochs": spec.get("configuration", {}).get("epochs")}
        write_job(job_id, status)
        log = (directory / "worker.log").open("wb")
        flags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
        env = os.environ.copy()
        env["PYTHONPATH"] = str(ROOT / "ai" / "src")
        env["PYTHONUTF8"] = "1"
        env.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
        try:
            worker = subprocess.Popen([sys.executable, "-m", "localvision_ai.api_worker", job_id], cwd=ROOT,
                                      env=env, stdout=log, stderr=subprocess.STDOUT, creationflags=flags,
                                      start_new_session=os.name != "nt")
        finally:
            log.close()
        current = read_job(job_id)
        current["pid"] = worker.pid
        write_job(job_id, current)
        return current


@asynccontextmanager
async def lifespan(_app: FastAPI):
    reconcile()
    yield


app = FastAPI(title="LocalVision AI Engine", version=VERSION, dependencies=[Depends(authorized)], lifespan=lifespan)


def reconcile() -> None:
    JOBS.mkdir(parents=True, exist_ok=True)
    for path in JOBS.glob("*/status.json"):
        status = json.loads(path.read_text(encoding="utf-8"))
        if status["state"] in {"queued", "running"} and not process_alive(status):
            status.update(state="interrupted", error="Worker not active after engine restart", finishedAt=now())
            write_job(status["id"], status)


@app.get("/health")
def health() -> dict:
    return {"status": "ready", "version": VERSION, "apiVersion": "1"}


@app.get("/hardware")
def hardware() -> dict:
    import torch

    devices = [{"name": "CPU", "type": "cpu", "available": True}]
    devices.append({"name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "NVIDIA CUDA",
                    "type": "cuda", "available": bool(torch.cuda.is_available())})
    return {"devices": devices}


@app.post("/datasets/validate")
def validate_dataset(body: dict) -> dict:
    try:
        root = area_path("datasets", str(body["datasetKey"]))
        return json.loads(load_dataset(root / "data.yaml", STORAGE / "datasets").model_dump_json())
    except (KeyError, ValueError, FileNotFoundError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/models/validate")
def validate_model(body: dict) -> dict:
    try:
        artifact, manifest = trusted_model(str(body["modelKey"]))
        from ultralytics import YOLO
        model = YOLO(str(artifact))
        return {"valid": True, "task": model.task, "classMapping": manifest["classMapping"],
                "sha256": manifest["sha256"], "architecture": manifest.get("architecture")}
    except (KeyError, ValueError, FileNotFoundError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/training/jobs", status_code=202)
def training_job(body: TrainRequest) -> dict:
    try:
        root = area_path("datasets", body.datasetKey)
        info = load_dataset(root / "data.yaml", STORAGE / "datasets")
        write_training_yaml(info, root / "training.yaml")
        config = TrainConfig(data=root / "data.yaml", storage_root=STORAGE / "datasets", runs_root=RUNS,
                             **body.configuration)
        spec = body.model_dump()
        spec["configuration"] = json.loads(config.as_json())
        return submit(body.jobId, "training", spec, config.device, f"job-{body.jobId}")
    except (ValueError, FileNotFoundError, TypeError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/inference/jobs", status_code=202)
def inference_job(body: InferRequest) -> dict:
    try:
        if len(body.imageIds) != len(body.imageKeys):
            raise ValueError("Image IDs and keys must match")
        trusted_model(body.modelKey)
        for key in body.imageKeys:
            if not area_path("images", key).is_file():
                raise ValueError("Image file is missing")
        return submit(body.jobId, "inference", body.model_dump(), body.device)
    except (ValueError, FileNotFoundError) as error:
        raise HTTPException(400, str(error)) from error


@app.get("/jobs/{job_id}")
def job_status(job_id: str) -> dict:
    try:
        return refresh(read_job(job_id))
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.get("/jobs/{job_id}/results")
def job_results(job_id: str) -> dict:
    status = refresh(read_job(job_id))
    if status["state"] != "completed":
        raise HTTPException(409, "Job has no completed results")
    return status.get("result", {})


@app.get("/jobs/{job_id}/logs")
def job_logs(job_id: str) -> dict:
    path = job_dir(job_id) / "worker.log"
    if not path.is_file():
        raise HTTPException(404, "Log unavailable")
    with path.open("rb") as stream:
        stream.seek(max(0, path.stat().st_size - 16000))
        return {"tail": stream.read().decode("utf-8", errors="replace")}


@app.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> dict:
    import psutil

    with LOCK:
        status = refresh(read_job(job_id))
        if status["state"] not in {"queued", "running"}:
            return status
        if process_alive(status):
            process = psutil.Process(status["pid"])
            children = process.children(recursive=True)
            for child in reversed(children):
                child.terminate()
            process.terminate()
            psutil.wait_procs([*children, process], timeout=5)
            for child in [*children, process]:
                if child.is_running():
                    child.kill()
        status.update(state="cancelled", finishedAt=now(), error=None)
        write_job(job_id, status)
        return status


@app.get("/artifacts/{area}/{key:path}")
def artifact_metadata(area: str, key: str) -> dict:
    try:
        path = area_path(area, key)
        if area not in {"models", "runs", "analysis"} or not path.is_file():
            raise ValueError("Artifact not found")
        return {"area": area, "key": key, "bytes": path.stat().st_size, "sha256": checksum(path)}
    except ValueError as error:
        raise HTTPException(404, str(error)) from error
