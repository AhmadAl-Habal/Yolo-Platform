"""Allowlisted YOLO11 detection weights and explicit local installation."""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path
from threading import Event, Lock, Thread
from urllib.request import Request, urlopen
from urllib.parse import urlparse

from .artifacts import checksum, write_json

RELEASE = "v8.3.0"
SOURCE = "https://github.com/ultralytics/assets/releases/download/v8.3.0/"
# Sizes from the official v8.3.0 GitHub release. The release does not publish SHA-256 digests.
CATALOG = {
    "yolo11n": {"variant": "Nano", "parametersMillions": 2.6, "cocoMap5095": 39.5, "flopsBillions": 6.5, "bytes": 5613764, "usage": "Smallest model; useful for constrained inference and quick experiments."},
    "yolo11s": {"variant": "Small", "parametersMillions": 9.4, "cocoMap5095": 47.0, "flopsBillions": 21.6, "bytes": 19313732, "usage": "Moderate compute and stronger published accuracy than Nano."},
    "yolo11m": {"variant": "Medium", "parametersMillions": 20.1, "cocoMap5095": 51.5, "flopsBillions": 68.1, "bytes": 40684120, "usage": "Higher compute and memory demand; check available hardware."},
    "yolo11l": {"variant": "Large", "parametersMillions": 25.3, "cocoMap5095": 53.4, "flopsBillions": 87.2, "bytes": 51387343, "usage": "High compute and memory demand; check available hardware."},
    "yolo11x": {"variant": "Extra large", "parametersMillions": 56.9, "cocoMap5095": 54.7, "flopsBillions": 195.3, "bytes": 114636239, "usage": "Highest compute in this catalog; verify GPU capacity first."},
}
# Previously downloaded on this workstation and inspected as a COCO detection checkpoint.
# This digest identifies that local artifact; it is not a published upstream digest.
LEGACY_N_SHA256 = "0ebbc80d4a7680d14987a577cd21342b65ecfd94632bd9a8da63ae6417644ee1"
LOCK = Lock()
ACTIVE: dict[str, Event] = {}


def entry(model_id: str) -> dict:
    if model_id not in CATALOG:
        raise ValueError("Unsupported base model")
    return CATALOG[model_id]


def file_for(model_id: str, root: Path) -> Path:
    entry(model_id)
    return root / f"{model_id}.pt"


def status_for(model_id: str, root: Path) -> Path:
    entry(model_id)
    return root / f"{model_id}.status.json"


def _read_status(model_id: str, root: Path) -> dict:
    file = status_for(model_id, root)
    if not file.is_file():
        return {"state": "not-installed", "downloadedBytes": 0}
    try:
        return json.loads(file.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return {"state": "invalid", "error": "Installation metadata is unreadable"}


def installed(model_id: str, root: Path, legacy_root: Path | None = None) -> tuple[Path, dict]:
    details = entry(model_id)
    target = file_for(model_id, root)
    status = _read_status(model_id, root)
    if target.is_file() and status.get("state") == "installed":
        if target.is_symlink() or status.get("source") != "official-download" or status.get("release") != RELEASE:
            raise ValueError("Managed base model provenance is invalid")
        if target.stat().st_size != details["bytes"] or checksum(target) != status.get("sha256"):
            raise ValueError("Base model size or checksum changed; reinstall it")
        return target, status
    if model_id == "yolo11n" and legacy_root:
        legacy = legacy_root / "yolo11n.pt"
        if legacy.is_file() and legacy.stat().st_size == details["bytes"] and checksum(legacy) == LEGACY_N_SHA256:
            return legacy, {"state": "installed", "source": "identified-existing-local", "sha256": LEGACY_N_SHA256,
                            "bytes": details["bytes"], "note": "Local artifact identified by its recorded checksum; upstream SHA-256 was not published."}
    raise ValueError("Base model weights are not installed or are incomplete")


def catalog(root: Path, legacy_root: Path | None = None) -> list[dict]:
    items = []
    for model_id, details in CATALOG.items():
        state = _read_status(model_id, root)
        if state.get("state") in {"downloading", "cancelling"} and model_id not in ACTIVE:
            state = {**state, "state": "interrupted", "error": "Download stopped when the engine restarted"}
            write_json(status_for(model_id, root), state)
        try:
            artifact, installed_state = installed(model_id, root, legacy_root)
            state = {**installed_state, "state": "installed", "localBytes": artifact.stat().st_size}
        except ValueError:
            if file_for(model_id, root).exists() and state.get("state") == "installed":
                state = {**state, "state": "invalid", "error": "Installed artifact failed size or checksum validation"}
        items.append({"id": model_id, "name": model_id.upper(), "architecture": model_id, **details,
                      "referenceResolution": 640, "benchmarkDataset": "COCO val2017, 80 classes", "pretrainedDataset": "COCO, 80 classes",
                      "benchmarkSource": "https://docs.ultralytics.com/models/yolo11/", "sourceUrl": SOURCE + model_id + ".pt",
                      "release": RELEASE, "licenseUrl": "https://www.ultralytics.com/license", "task": "detect",
                      "engineSupported": True, **state})
    return items


def _validate_checkpoint(path: Path, model_id: str) -> None:
    # Only call for the fixed official URL after expected-size verification.
    from ultralytics import YOLO
    model = YOLO(str(path))
    if model.task != "detect" or model.model.yaml.get("scale") != model_id[-1] or len(model.names) != 80 or model.names[0] != "person" or model.names[79] != "toothbrush":
        raise ValueError("Downloaded checkpoint is incompatible with this YOLO11 detection catalog entry")


def _download(model_id: str, root: Path, stop: Event) -> None:
    expected = entry(model_id)["bytes"]
    target = file_for(model_id, root)
    partial = root / f"{model_id}.partial.pt"
    status_path = status_for(model_id, root)
    downloaded = 0
    digest = sha256()
    try:
        root.mkdir(parents=True, exist_ok=True)
        request = Request(SOURCE + model_id + ".pt", headers={"User-Agent": "LocalVision-AI/1"})
        with urlopen(request, timeout=30) as response, partial.open("wb") as output:
            final_url = response.geturl() if hasattr(response, "geturl") else request.full_url
            parsed = urlparse(final_url)
            if parsed.scheme != "https" or parsed.hostname not in {"github.com", "release-assets.githubusercontent.com"}:
                raise ValueError("Official download redirected to an untrusted host")
            while chunk := response.read(1024 * 1024):
                if stop.is_set():
                    raise InterruptedError("Download cancelled")
                downloaded += len(chunk)
                if downloaded > expected:
                    raise ValueError("Official artifact is larger than its published release size")
                output.write(chunk)
                digest.update(chunk)
                write_json(status_path, {"state": "downloading", "downloadedBytes": downloaded, "totalBytes": expected,
                                         "progress": round(100 * downloaded / expected, 1)})
        if downloaded != expected:
            raise ValueError("Download ended before the published artifact size was reached")
        _validate_checkpoint(partial, model_id)
        partial.replace(target)
        write_json(status_path, {"state": "installed", "source": "official-download", "sha256": digest.hexdigest(),
                                 "bytes": downloaded, "release": RELEASE})
    except BaseException as error:
        partial.unlink(missing_ok=True)
        write_json(status_path, {"state": "cancelled" if isinstance(error, InterruptedError) else "failed",
                                 "downloadedBytes": downloaded, "totalBytes": expected, "error": str(error)})
    finally:
        with LOCK:
            ACTIVE.pop(model_id, None)


def install(model_id: str, root: Path, legacy_root: Path | None = None) -> dict:
    entry(model_id)
    with LOCK:
        try:
            installed(model_id, root, legacy_root)
            return next(item for item in catalog(root, legacy_root) if item["id"] == model_id)
        except ValueError:
            pass
        if model_id in ACTIVE:
            return _read_status(model_id, root)
        stop = Event()
        ACTIVE[model_id] = stop
        write_json(status_for(model_id, root), {"state": "downloading", "downloadedBytes": 0, "totalBytes": entry(model_id)["bytes"], "progress": 0})
        Thread(target=_download, args=(model_id, root, stop), daemon=True, name=f"base-model-{model_id}").start()
        return _read_status(model_id, root)


def cancel(model_id: str, root: Path) -> dict:
    entry(model_id)
    with LOCK:
        if model_id in ACTIVE:
            ACTIVE[model_id].set()
            state = _read_status(model_id, root)
            state["state"] = "cancelling"
            write_json(status_for(model_id, root), state)
    return _read_status(model_id, root)


def remove(model_id: str, root: Path) -> dict:
    entry(model_id)
    with LOCK:
        if model_id in ACTIVE:
            raise ValueError("Cancel the active download before removing its weights")
        file_for(model_id, root).unlink(missing_ok=True)
        status_for(model_id, root).unlink(missing_ok=True)
        (root / f"{model_id}.partial.pt").unlink(missing_ok=True)
    return {"state": "not-installed"}
