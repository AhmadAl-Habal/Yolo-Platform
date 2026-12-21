"""Verify the installed AI stack with a real synchronized CUDA computation."""

import importlib.metadata as metadata
import json
import subprocess
import sys

import torch


if not torch.cuda.is_available():
    raise RuntimeError("CUDA is unavailable; GPU verification failed.")

device = torch.device("cuda:0")
matrix = torch.rand((1024, 1024), device=device)
product = matrix @ matrix
torch.cuda.synchronize(device)
mean = float(product.mean().item())
free_bytes, total_bytes = torch.cuda.mem_get_info(device)
driver = subprocess.check_output(
    ["nvidia-smi", "--query-gpu=driver_version", "--format=csv,noheader"],
    text=True,
    encoding="utf-8",
).strip().splitlines()[0]

print(json.dumps({
    "python": sys.version.split()[0],
    "packages": {name: metadata.version(name) for name in (
        "pip", "torch", "torchvision", "ultralytics", "numpy", "opencv-python",
        "pillow", "pyyaml", "pydantic", "pytest",
    )},
    "torch_cuda_runtime": torch.version.cuda,
    "driver": driver,
    "gpu": torch.cuda.get_device_name(device),
    "vram_total_bytes": total_bytes,
    "vram_free_bytes_at_check": free_bytes,
    "cuda_available": True,
    "matrix_mean": mean,
    "cuda_synchronized": True,
}, indent=2))
