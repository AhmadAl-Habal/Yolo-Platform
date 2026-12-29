"""Local device and OCR diagnostics. The API must not retain a CUDA context."""
import importlib.util
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
from threading import Lock
import time


def cuda_oom(error: BaseException) -> bool:
    return (type(error).__name__ == "OutOfMemoryError" and type(error).__module__.startswith("torch")
            or "cuda out of memory" in str(error).lower()
            or "cuda error: out of memory" in str(error).lower())


def probe_cuda(torch) -> dict:
    info = {"cuda_available": False, "cuda_runtime": torch.version.cuda}
    if not torch.version.cuda:
        return {**info, "issue": "CPU_ONLY"}
    try:
        if not torch.cuda.is_available():
            return {**info, "issue": "CUDA_UNAVAILABLE"}
        matrix = torch.ones((32, 32), device="cuda:0")
        result = (matrix @ matrix).sum()
        torch.cuda.synchronize(0)
        if result.item() != 32768:
            return {**info, "issue": "CUDA_EXECUTION_FAILED"}
        free, total = torch.cuda.mem_get_info(0)
        return {**info, "cuda_available": True, "name": torch.cuda.get_device_name(0),
                "memoryBytes": total, "freeBytes": free, "tensor_check": result.item()}
    except Exception as error:
        return {**info, "issue": "CUDA_OUT_OF_MEMORY" if cuda_oom(error) else "CUDA_EXECUTION_FAILED"}


_lock = Lock()
_cached: dict = {}
_expires = 0.0


def cuda_status() -> dict:
    global _cached, _expires
    with _lock:
        if time.monotonic() >= _expires:
            try:
                child = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--probe"],
                                       capture_output=True, encoding="utf-8", timeout=15, check=True)
                _cached = json.loads(child.stdout)
            except (OSError, ValueError, subprocess.SubprocessError):
                _cached = {"cuda_available": False, "cuda_runtime": None, "issue": "CUDA_EXECUTION_FAILED"}
            _expires = time.monotonic() + (90 if _cached["cuda_available"] else 10)
        return _cached.copy()


def ocr_status() -> dict:
    backend = os.environ.get("LOCALVISION_OCR_BACKEND", "tesseract").strip().lower()
    issues = []
    if backend not in {"rapidocr", "consensus", "tesseract"}:
        return {"ocrBackend": "unknown", "ocrIssues": ["OCR_CONFIG"]}
    if backend in {"tesseract", "consensus"}:
        try:
            langs = subprocess.run([os.environ.get("LOCALVISION_TESSERACT", "tesseract"), "--list-langs"],
                                   capture_output=True, timeout=4, check=True)
            if b"eng" not in langs.stdout.splitlines():
                issues.append("TESSERACT_MISSING")
        except (OSError, subprocess.SubprocessError):
            issues.append("TESSERACT_MISSING")
    if backend in {"rapidocr", "consensus"}:
        package = importlib.util.find_spec("rapidocr_onnxruntime")
        if (not package or not package.origin or not importlib.util.find_spec("onnxruntime")
                or len(list((Path(package.origin).parent / "models").glob("*.onnx"))) < 3):
            issues.append("RAPIDOCR_MISSING")
    return {"ocrBackend": backend, "ocrIssues": issues}


def inspect(*, include_ocr=True):
    import torch
    info = {"os": platform.platform(), "python": sys.version, "torch": torch.__version__,
            **probe_cuda(torch)}
    if include_ocr:
        info.update(ocr_status())
    try:
        info["nvidia_smi"] = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,driver_version,memory.total", "--format=csv,noheader"],
            text=True, encoding="utf-8", timeout=5).strip()
    except (OSError, subprocess.SubprocessError):
        info["nvidia_smi_error"] = "nvidia-smi unavailable"
    return info


if __name__ == "__main__":
    if "--probe" in sys.argv:
        import torch
        print(json.dumps(probe_cuda(torch)))
    else:
        print(json.dumps(inspect(), indent=2))
