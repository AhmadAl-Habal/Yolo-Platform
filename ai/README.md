# LocalVision AI Python engine

The FastAPI engine provides local YOLO11 training, evaluation, and inference. Its source is in `ai/src/localvision_ai`; the virtual environment, datasets, runs, and checkpoints are local generated files excluded from Git.

On a fresh Windows machine, create `ai/.venv` with Python 3.11 and install exactly one wheel profile: `ai/requirements/cuda.txt` for an NVIDIA CUDA workstation or `ai/requirements/cpu.txt` for an Intel CPU inference workstation. Then install `ai/requirements/app.txt` and the local package with `-e ai --no-deps`. The exact commands and artifact transfer procedure are in [the Windows installation guide](../docs/windows-publication-and-transfer.md). No environment activation is required.

The root `npm.cmd run start:engine` command launches the service on `127.0.0.1:8000` with the private `AI_ENGINE_TOKEN` from `.env`; `npm.cmd run start:local` starts it alongside Next.js. For standalone hardware checks, run `& '.\ai\.venv\Scripts\python.exe' -m localvision_ai.cli hardware` from the repository root.
