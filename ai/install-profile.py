"""Explicit, fail-fast setup. Nothing imports or runs this installer on startup."""
import argparse
import importlib.metadata as metadata
import os
from pathlib import Path
import subprocess
import sys

AI = Path(__file__).resolve().parent


def main():
    os.environ["PYTHONUTF8"] = "1"
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", choices=["cpu", "cuda"])
    parser.add_argument("--rapidocr", action="store_true", help="Include the optional CPU OCR stack")
    parser.add_argument("--check-only", action="store_true", help="Verify without installing anything")
    args = parser.parse_args()
    if Path(sys.prefix).resolve() != (AI / ".venv").resolve() or sys.prefix == sys.base_prefix:
        parser.error("Run with ai/.venv/bin/python or ai\\.venv\\Scripts\\python.exe from this clone.")
    if sys.version_info[:2] != (3, 11):
        parser.error("Use Python 3.11 for the pinned wheel profiles.")

    requirements = AI / "requirements"
    wheels = requirements / f"{args.profile}.txt"
    pins = [line for line in wheels.read_text("utf-8").splitlines() if line.startswith("torch")]
    pip = [sys.executable, "-m", "pip"]
    print(f"Python {sys.executable} | {args.profile} | {', '.join(pins)}", flush=True)
    if not args.check_only:
        subprocess.run([*pip, "install", "-r", wheels], check=True)
    for pin in pins:
        name, version = pin.split("==")
        if metadata.version(name) != version:
            raise SystemExit(f"Expected {pin}, found {metadata.version(name)}. Check the selected profile.")
    if not args.check_only:
        # Keep the local build suffixes pinned during dependency resolution too.
        shared = ["-r", requirements / "app.txt"]
        if args.rapidocr:
            shared.extend(["-r", requirements / "ocr-experimental.txt"])
        subprocess.run([*pip, "install", *pins, *shared], check=True)
        subprocess.run([*pip, "install", "--no-deps", "-e", AI], check=True)

    import torch
    import torchvision
    import cv2
    print("PyTorch", torch.__version__, "torchvision", torchvision.__version__, "OpenCV", cv2.__version__)
    if args.rapidocr:
        from rapidocr_onnxruntime import RapidOCR
        RapidOCR()
        print("RapidOCR initialized")
    if args.profile == "cuda":
        subprocess.run([sys.executable, AI / "verify-cuda.py"], check=True)
    elif torch.version.cuda is not None:
        raise SystemExit("Expected CPU-only PyTorch.")
    subprocess.run([*pip, "check"], check=True)


if __name__ == "__main__":
    try:
        main()
    except metadata.PackageNotFoundError as error:
        raise SystemExit(f"Missing dependency: {error.name}. Install the selected profile first.") from None
    except subprocess.CalledProcessError as error:
        raise SystemExit(error.returncode) from None
