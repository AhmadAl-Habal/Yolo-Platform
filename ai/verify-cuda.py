"""Verify device zero with the same synchronized computation as the engine."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))
from localvision_ai.hardware import inspect

info = inspect(include_ocr=False)
if info["cuda_available"]:
    info.update(gpu=info["name"], vram_total_bytes=info["memoryBytes"],
                vram_free_bytes_at_check=info["freeBytes"], cuda_synchronized=True,
                torch_cuda_runtime=info["cuda_runtime"])
print(json.dumps(info, indent=2))
if not info["cuda_available"]:
    raise SystemExit({
        "CPU_ONLY": "CPU-only PyTorch. For NVIDIA install ai/requirements/cuda.txt with this venv's Python.",
        "CUDA_OUT_OF_MEMORY": "GPU memory exhausted. Close GPU applications and retry.",
    }.get(info["issue"], "CUDA execution failed. Check the NVIDIA driver, PyTorch runtime and GPU compatibility."))
