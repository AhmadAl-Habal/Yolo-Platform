# LocalVision AI Python engine

The FastAPI engine provides local YOLO11 training, evaluation, and inference. Its source is in `ai/src/localvision_ai`; the virtual environment, datasets, runs, and checkpoints are local generated files excluded from Git.

Use the clone's Python 3.11 environment on Windows or Linux. Run `& '.\ai\.venv\Scripts\python.exe' ai/install-profile.py cuda` in PowerShell or `ai/.venv/bin/python ai/install-profile.py cuda` in Bash for NVIDIA. Choose `cpu` instead for CPU-only execution. Add `--rapidocr` to include the optional OCR stack. Append `--check-only` to verify without installing. See [installation and device checks](../docs/installation.md).

From the repository root, `npm run start:engine` starts FastAPI on loopback. `npm run start:local` starts it alongside Next.js. Use `npm.cmd` in Windows PowerShell. The launcher reads `.env` and selects the platform-specific Python in `ai/.venv`. It never invokes pip.
