"""Authenticated localhost API. The application owns identities and SQLite; this service owns computation."""

from __future__ import annotations

from datetime import datetime, timezone
from collections import Counter
from contextlib import asynccontextmanager
from hashlib import sha256
import hmac
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import shutil
from threading import Lock
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .artifacts import checksum, training_history, write_json
from .config import TrainConfig
from .datasets import load_dataset, write_training_yaml
from . import base_models
from .hardware import cuda_status, ocr_status
from .training import resume_eligibility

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
    if area not in {"datasets", "models", "images", "runs", "analysis", "engine-jobs", "base-models"}:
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


class IdentifierConfig(BaseModel):
    plateClasses: list[str] = Field(min_length=1, max_length=10)
    vehicleClasses: list[str] = Field(min_length=1, max_length=10)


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
    identifierConfig: IdentifierConfig | None = None


class OcrRetryRequest(BaseModel):
    imageKey: str
    box: list[float] = Field(min_length=4, max_length=4)


def process_alive(status: dict) -> bool:
    import psutil

    pid = status.get("pid")
    if not isinstance(pid, int):
        return False
    try:
        process = psutil.Process(pid)
        command = process.cmdline()
        return process.is_running() and command[-3:] == ["-m", "localvision_ai.api_worker", status["id"]]
    except (psutil.NoSuchProcess, psutil.AccessDenied):
        return False


def finish_stopped_worker(status: dict, state: str, error: str | None) -> dict:
    # A worker can publish its terminal result between a status read and the PID check.
    current = read_job(status["id"])
    if current["state"] not in {"running", "queued"} or current.get("pid") != status.get("pid"):
        return current
    status.update(state=state, error=error, finishedAt=now())
    if status.get("type") == "training" and status.get("runDirectory"):
        root = area_path("runs", status["runDirectory"])
        metadata = root / "run.json"
        if metadata.is_file():
            record = json.loads(metadata.read_text(encoding="utf-8"))
            # Never rewrite a finished training run when a later evaluation was stopped.
            event = (record.get("resumeEvents") or [{}])[-1]
            if record.get("state") == "running" and event.get("jobId", status["id"]) == status["id"]:
                record.update(state=state, finishedUtc=status["finishedAt"], error=error,
                              epochsCompleted=len(training_history(root / "results.csv")))
                if status.get("elapsedSeconds") is not None:
                    record["durationSeconds"] = status["elapsedSeconds"]
                if event:
                    event.update(state=state, finishedUtc=status["finishedAt"])
                write_json(metadata, record)
    write_job(status["id"], status)
    return status


def refresh(status: dict) -> dict:
    if status["state"] not in {"queued", "running"}:
        return status
    if not status.get("pid"):
        created = datetime.fromisoformat(status["createdAt"])
        if (datetime.now(timezone.utc) - created).total_seconds() > 30:
            return finish_stopped_worker(status, "interrupted", "Worker never started")
    run = status.get("runDirectory")
    if run:
        progress_file = area_path("runs", run) / "progress.json"
        if progress_file.is_file():
            progress = json.loads(progress_file.read_text(encoding="utf-8"))
            status["progress"] = min(99, float(progress.get("progress", 0)))
            status["epoch"] = progress.get("epoch")
            status["elapsedSeconds"] = progress.get("elapsedSeconds")
            status["gpuMemoryBytes"] = progress.get("gpuMemoryBytes")
        history = training_history(area_path("runs", run) / "results.csv")
        if history:
            status["latestMetrics"] = history[-1]
            if len(history) > 1:
                elapsed = history[-1].get("time", 0)
                remaining = max(0, (status.get("epochs", 0) - len(history)) * elapsed / len(history))
                status["estimatedRemainingSeconds"] = round(remaining, 1)
    if status["state"] in {"queued", "running"} and status.get("pid") and not process_alive(status):
        return finish_stopped_worker(status, "interrupted", "Worker stopped before completing the job")
    elif status["state"] == "running" and status.get("pid"):
        import psutil
        try:
            worker = psutil.Process(status["pid"])
            status["processMemoryBytes"] = sum(p.memory_info().rss for p in [worker, *worker.children(recursive=True)])
            status["systemCpuPercent"] = psutil.cpu_percent(interval=None)
            status["systemRamPercent"] = psutil.virtual_memory().percent
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return status


def submit(job_id: str, kind: str, spec: dict, device: str, run: str | None = None) -> dict:
    with LOCK:
        directory = job_dir(job_id)
        if directory.exists():
            if json.loads((directory / "spec.json").read_text(encoding="utf-8")) != spec:
                raise HTTPException(409, "Job identifier already belongs to a different request")
            return refresh(read_job(job_id))
        JOBS.mkdir(parents=True, exist_ok=True)
        for path in JOBS.glob("*/status.json"):
            existing = refresh(json.loads(path.read_text(encoding="utf-8")))
            if run and existing.get("runDirectory") == run and existing["state"] in {"queued", "running"}:
                raise HTTPException(409, "Training run already has an active worker")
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


@app.post("/identifier/ocr")
def identifier_ocr(body: OcrRetryRequest) -> dict:
    from PIL import Image
    from .identifier import crop_box, recognize_configured_crop

    try:
        source = area_path("images", body.imageKey)
        with Image.open(source) as image:
            crop = crop_box(image.convert("RGB"), body.box)
            if crop is None:
                return {"status": "invalid-crop", "text": "", "confidence": None}
            return recognize_configured_crop(crop)
    except (ValueError, OSError):
        raise HTTPException(400, "Image or crop is unavailable")


def reconcile() -> None:
    JOBS.mkdir(parents=True, exist_ok=True)
    for path in JOBS.glob("*/status.json"):
        status = json.loads(path.read_text(encoding="utf-8"))
        refresh(status)


@app.get("/health")
def health() -> dict:
    return {"status": "ready", "version": VERSION, "apiVersion": "1"}


@app.get("/hardware")
def hardware() -> dict:
    gpu = cuda_status()
    cuda = {"name": gpu.get("name", "NVIDIA CUDA"), "type": "cuda", "available": gpu["cuda_available"]}
    if gpu["cuda_available"]:
        cuda["memoryBytes"] = gpu["memoryBytes"]
    return {"devices": [{"name": "CPU", "type": "cpu", "available": True}, cuda],
            "cudaIssue": gpu.get("issue"), **ocr_status()}


@app.get("/system")
def system_info() -> dict:
    import importlib.metadata
    import sys
    gpu = cuda_status()

    try:
        ultralytics_version = importlib.metadata.version("ultralytics")
    except importlib.metadata.PackageNotFoundError:
        ultralytics_version = None
    return {"python": sys.version.split()[0], "torch": importlib.metadata.version("torch"),
            "ultralytics": ultralytics_version, "cudaAvailable": gpu["cuda_available"],
            "cudaRuntime": gpu["cuda_runtime"]}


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
        model_names = [str(model.names[index]) for index in sorted(model.names)]
        mapped_names = [str(item["name"]) for item in manifest["classMapping"]]
        if model_names != mapped_names:
            raise ValueError("Checkpoint class names do not match the registered ordered class mapping")
        return {"valid": True, "task": model.task, "classMapping": manifest["classMapping"],
                "sha256": manifest["sha256"], "architecture": manifest.get("architecture")}
    except (KeyError, ValueError, FileNotFoundError) as error:
        raise HTTPException(400, str(error)) from error


@app.get("/base-models")
def list_base_models() -> dict:
    return {"models": base_models.catalog(STORAGE / "base-models", ROOT)}


@app.post("/base-models/{model_id}/install", status_code=202)
def install_base_model(model_id: str) -> dict:
    try:
        return base_models.install(model_id, STORAGE / "base-models", ROOT)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.post("/base-models/{model_id}/cancel")
def cancel_base_model(model_id: str) -> dict:
    try:
        return base_models.cancel(model_id, STORAGE / "base-models")
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.delete("/base-models/{model_id}")
def remove_base_model(model_id: str) -> dict:
    try:
        if model_id == "yolo11n" and not base_models.file_for(model_id, STORAGE / "base-models").is_file():
            raise ValueError("The identified legacy YOLO11n file is outside managed storage; move it manually if needed")
        for item in JOBS.glob("*/status.json"):
            status = refresh(json.loads(item.read_text(encoding="utf-8")))
            if status.get("state") in {"queued", "running"}:
                spec = json.loads((item.parent / "spec.json").read_text(encoding="utf-8"))
                cfg = spec.get("configuration", {})
                if cfg.get("init_mode") == "pretrained" and (cfg.get("base_model_id") or cfg.get("architecture")) == model_id:
                    raise ValueError("An active training job uses this base model")
        return base_models.remove(model_id, STORAGE / "base-models")
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


def training_preflight(body: TrainRequest) -> dict:
    root = area_path("datasets", body.datasetKey)
    info = load_dataset(root / "data.yaml", STORAGE / "datasets")
    config = TrainConfig(data=root / "data.yaml", storage_root=STORAGE / "datasets", runs_root=RUNS, **body.configuration)
    errors: list[str] = []
    warnings: list[str] = []
    error_codes: list[str] = []
    warning_codes: list[str] = []

    def add_error(code: str, message: str) -> None:
        errors.append(message)
        error_codes.append(code)

    def add_warning(code: str, message: str) -> None:
        warnings.append(message)
        warning_codes.append(code)
    if config.device == "cuda":
        gpu = cuda_status()
        if not gpu["cuda_available"]:
            add_error(gpu["issue"], "CUDA check failed. Check the PyTorch build and driver or choose CPU.")
    if config.init_mode == "pretrained":
        try:
            base_models.installed(config.base_model_id or config.architecture, STORAGE / "base-models", ROOT)
        except ValueError as error:
            add_error("BASE_WEIGHTS_UNAVAILABLE", str(error))
    elif config.init_mode == "custom":
        try:
            artifact, manifest = trusted_model(config.source_model_key or "")
            if manifest.get("architecture") != config.architecture:
                add_error("CUSTOM_ARCHITECTURE", "Custom model architecture differs from the selected architecture")
            from ultralytics import YOLO
            model = YOLO(str(artifact))
            if model.task != "detect" or [str(model.names[i]) for i in sorted(model.names)] != [item["name"] for item in manifest["classMapping"]]:
                add_error("CUSTOM_MAPPING", "Custom model task or class mapping differs from its trusted manifest")
            if [item["name"] for item in manifest["classMapping"]] != info.names:
                add_warning("TARGET_CLASSES_DIFFER", "Target classes differ from the source checkpoint. Ultralytics will initialize a matching detection head; verify the resulting validation metrics.")
        except (ValueError, FileNotFoundError) as error:
            add_error("CUSTOM_CHECKPOINT_UNAVAILABLE", str(error))
    elif config.init_mode == "resume":
        try:
            run = area_path("runs", config.resume_run_key or "")
            eligibility = resume_eligibility(run / "weights" / "last.pt")
            old = eligibility["configuration"]
            if Path(old["data"]).resolve() != config.data.resolve() or old["architecture"] != config.architecture:
                add_error("RESUME_DATASET", "Resume checkpoint belongs to a different dataset or architecture")
            if json.loads((run / "run.json").read_text(encoding="utf-8")).get("dataset", {}).get("names") != info.names:
                add_error("RESUME_CLASSES", "Resume dataset class mapping changed since the interrupted run")
            if old["device"] != config.device:
                add_error("RESUME_DEVICE", "Resume requires the originally selected device")
            if old["epochs"] != config.epochs:
                add_error("RESUME_EPOCHS", "Resume requires the original configured epoch count")
        except (ValueError, FileNotFoundError, KeyError) as error:
            add_error("RESUME_CHECKPOINT_UNAVAILABLE", str(error))
    if info.image_counts["train"] < 100:
        add_warning("SMALL_TRAIN_SET", "Training split has fewer than 100 images; results may vary substantially")
    if info.annotation_counts.get("train", 0) == 0:
        add_error("NO_ANNOTATIONS", "Training split has no object annotations")
    else:
        class_counts: Counter[int] = Counter()
        train_images = info.splits["train"]
        for image in train_images.rglob("*"):
            if image.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp", ".bmp"}:
                continue
            parts = list(image.parts)
            parts[max(index for index, part in enumerate(parts) if part == "images")] = "labels"
            label = Path(*parts).with_suffix(".txt")
            if label.is_file():
                for line in label.read_text(encoding="utf-8").splitlines():
                    if line.strip():
                        class_counts[int(line.split()[0])] += 1
        if any(class_counts[index] == 0 for index in range(len(info.names))):
            add_warning("MISSING_CLASS_ANNOTATIONS", "One or more classes have no training annotations")
        elif min(class_counts.values()) and max(class_counts.values()) > 5 * min(class_counts.values()):
            add_warning("IMBALANCED_CLASSES", "Training annotations are imbalanced by more than 5:1 across classes")
    if "test" not in info.splits:
        add_warning("NO_TEST_SPLIT", "No independent test split is available; only validation will be reported")
    if config.device == "cpu":
        add_warning("CPU_SLOW", "CPU training may take considerably longer than CUDA training")
    if config.device == "cuda" and gpu["cuda_available"] and (
            config.architecture in {"yolo11l", "yolo11x"} or gpu["memoryBytes"] <= 2 * 1024**3 or
            (gpu["memoryBytes"] <= 4 * 1024**3 and
             (config.batch > 2 or config.imgsz > 416 or config.architecture != "yolo11n"))):
        add_warning("GPU_MEMORY_RISK", "Limited GPU memory. Prefer YOLO11n and Low Memory or choose CPU.")
    free = shutil.disk_usage(STORAGE if STORAGE.exists() else ROOT).free
    if free < 512 * 1024 * 1024:
        add_error("DISK_CRITICAL", "Less than 512 MiB of storage is free for checkpoints and logs")
    elif free < 2 * 1024 * 1024 * 1024:
        add_warning("DISK_LOW", "Less than 2 GiB of storage is free; monitor checkpoint space")
    if not errors:
        write_training_yaml(info, root / "training.yaml")
    return {"ready": not errors, "errors": errors, "warnings": warnings, "errorCodes": error_codes, "warningCodes": warning_codes, "dataset": {
        "names": info.names, "imageCounts": info.image_counts, "annotationCounts": info.annotation_counts,
        "normalizedYamlAvailable": (root / "training.yaml").is_file()},
        "hardware": {"device": config.device, "freeBytes": free}}


@app.post("/training/preflight")
def preflight(body: TrainRequest) -> dict:
    try:
        return training_preflight(body)
    except (ValueError, FileNotFoundError, TypeError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/training/jobs", status_code=202)
def training_job(body: TrainRequest) -> dict:
    try:
        root = area_path("datasets", body.datasetKey)
        result = training_preflight(body)
        if not result["ready"]:
            raise ValueError("; ".join(result["errors"]))
        info = load_dataset(root / "data.yaml", STORAGE / "datasets")
        write_training_yaml(info, root / "training.yaml")
        config = TrainConfig(data=root / "data.yaml", storage_root=STORAGE / "datasets", runs_root=RUNS,
                             **body.configuration)
        spec = body.model_dump()
        spec["configuration"] = json.loads(config.as_json())
        return submit(body.jobId, "training", spec, config.device,
                      config.resume_run_key if config.init_mode == "resume" else f"job-{body.jobId}")
    except (ValueError, FileNotFoundError, TypeError) as error:
        raise HTTPException(400, str(error)) from error


@app.post("/inference/jobs", status_code=202)
def inference_job(body: InferRequest) -> dict:
    try:
        if len(body.imageIds) != len(body.imageKeys):
            raise ValueError("Image IDs and keys must match")
        if len(set(body.imageIds)) != len(body.imageIds) or len(set(body.imageKeys)) != len(body.imageKeys):
            raise ValueError("Each image must appear only once")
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
        with LOCK:
            return refresh(read_job(job_id))
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.get("/jobs/{job_id}/results")
def job_results(job_id: str) -> dict:
    status = job_status(job_id)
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
            try:
                process = psutil.Process(status["pid"])
                children = process.children(recursive=True)
            except psutil.NoSuchProcess:
                return refresh(read_job(job_id))
            # The venv launcher can exit immediately when its worker stops.
            targets = [*reversed(children), process]
            for target in targets:
                try:
                    target.terminate()
                except psutil.NoSuchProcess:
                    pass
            _, alive = psutil.wait_procs(targets, timeout=5)
            for target in alive:
                try:
                    target.kill()
                except psutil.NoSuchProcess:
                    pass
            if alive and psutil.wait_procs(alive, timeout=5)[1]:
                raise HTTPException(503, "Worker shutdown could not be confirmed")
        return finish_stopped_worker(status, "cancelled", None)


@app.get("/artifacts/{area}/{key:path}")
def artifact_metadata(area: str, key: str) -> dict:
    try:
        path = area_path(area, key)
        if area not in {"models", "runs", "analysis"} or not path.is_file():
            raise ValueError("Artifact not found")
        return {"area": area, "key": key, "bytes": path.stat().st_size, "sha256": checksum(path)}
    except ValueError as error:
        raise HTTPException(404, str(error)) from error
