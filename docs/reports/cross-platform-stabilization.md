# LocalVision AI cross-platform release check

## Decision

Ready for private source review. Windows execution was checked on the existing workstation. Pop!_OS, a clean dependency installation and the 2 GiB Quadro T500 require owner acceptance. No training, database migration, package installation, commit or push was performed.

## Findings and fixes

- **CPU versus CUDA.** The reported T500 machine has CPU-only PyTorch. The old unqualified pins could leave an existing CPU build installed when switching indexes. [Python version matching](https://packaging.python.org/en/latest/specifications/version-specifiers/#version-matching) explains why. Both [PyTorch 2.7.1 profiles](https://pytorch.org/get-started/previous-versions/#v271) now pin torch and torchvision with matching `+cpu` or `+cu128` labels. The installer requires an explicit choice. Both launchers check this clone's virtual environment before starting services. Startup does not install or switch packages.
- **Hardware.** The engine checks a synchronized PyTorch matrix product in a short-lived process. A live worker checks again before CUDA computation. System Status shows reported VRAM, CPU-only or failed-execution guidance, and missing OCR components. A failed CUDA job retains its failure state. Memory errors have English and Arabic recovery messages. Close GPU apps, select YOLO11n and Low Memory, or run on CPU.
- **Training Studio.** New jobs and Quick Smoke Test use the following limited-memory settings. Copied and resumed configurations keep their saved settings. Smaller inputs can reduce small-object recall. The presets are starting points, without a guarantee that training fits.

| Reported memory | Default | Input | Batch | Workers |
| --- | --- | ---: | ---: | ---: |
| 2 GiB | Low Memory | 320 | 1 | 0 |
| 4 GiB | Low Memory | 416 | 2 | 1 |
| 8 GiB | Balanced Training | 640 | 8 | 2 |

- **Dataset import.** The old reader grouped ZIP header and directory failures under one message. The local interrupted PPE ZIP reproduced it with a missing end record. A separate valid Santu export failed split validation because of a wrapper folder. Both cases have been retested. The original Pop!_OS upload was unavailable, so its exact cause remains unknown.
- **Archive handling.** The same checked entry list now drives validation and extraction. A common wrapper, UTF-8 names, standard Windows separators, data.yml and normal Roboflow paths are supported. The API distinguishes incomplete multipart uploads, unsupported encryption/compression, damaged entries, permission failures, disk space and long paths. Traversal, symlink, name collision and size checks apply before extraction. Each import uses a new directory with exclusive file creation and transactional registration. Failure cleans only the new import. Existing versions remain untouched. The request and archive still use memory. See [limits and ZIP diagnostics](../installation.md#dataset-zip-troubleshooting).
- **Portability.** The current model package already uses relative slash-separated entries. The existing Santu package passed checksum validation for all ten artifacts. Its manifest and both evaluation JSON files had no detected workstation paths. No new package or database format is needed.

## Verification

| Check | Result |
| --- | --- |
| Windows Python 3.11.9, torch 2.7.1+cu128, torchvision 0.22.1+cu128, RTX 3070 Laptop | CUDA runtime 12.8, synchronized sum 32768, 8 GiB reported. Hardware and system endpoints agreed in direct engine calls. |
| Real Santu checkpoint and private pickup image | CPU and CUDA both detected one vehicle (~0.946) and one plate (~0.861). RapidOCR read `BBX 3499` (~0.994), associated with the single vehicle. Both runs returned the project candidate `BBX3499`, Demo Vehicle 01, Demo Owner 01. No automatic confirmed link was created. |
| Human review and history | Read-only reopening of the previous confirmed result matched the candidate fields. Isolated persistence tests covered correction, confirmation, save, reload and stable history. The new inference checks used the engine and lookup code directly. No new browser session or owner record was created. A single example does not establish OCR reliability. |
| OCR dependencies | Tesseract listed English data. The isolated generated-plate test used real Tesseract. RapidOCR initialized and read the real crop. Missing-dependency feedback and GPU memory errors were tested with fixtures. |
| Real ZIPs, read-only | Wrapped and flat Santu each validated with 245/70/35 train/validation/test images and 1,123 boxes. PPE validated with 800/100/100 and 14,863 boxes. A smaller 27-image archive passed too. |
| Automated | 43 Python tests passed, including five new checks. 76 focused Vitest tests passed across 15 files, followed by 31 passes across three affected files with two more cases (78 distinct tests). TypeScript, ESLint, launcher syntax and Git whitespace checks passed. No full build or broad browser cycle in this focused pass. |
| Environment caveat | The CPU profile check correctly rejected the CUDA environment. CUDA and RapidOCR verification succeeded. The final `pip check` failed because unrelated, previously installed EasyOCR 1.7.2 requests opencv-python-headless. The supported stack uses opencv-python. No extra OpenCV distribution was installed. Use the documented clean profiles on new machines. Python tests also reported an upstream Starlette/httpx deprecation warning. |

## Operator instructions

Use the [full setup guide](../installation.md) for Git, Node 24, Python 3.11, fresh local secrets, database initialization, masked first administrator, OCR and updates. For existing installations, finish jobs, stop services and back up before updating. Keep this machine's `.env`, database and storage. Run from the updated clone. For an already working installation skip the installer and use the final startup command.

**Windows PowerShell** — current machine, existing CUDA profile

```powershell
& '.\ai\.venv\Scripts\python.exe' ai/verify-cuda.py
npm.cmd run start:local
```

On a fresh Windows clone the profile command after creating the venv is `& '.\ai\.venv\Scripts\python.exe' ai/install-profile.py cuda --rapidocr`. Use `cpu` instead for CPU-only PyTorch.

**Pop!_OS Bash** — existing T500 clone after pulling the release and completing the [backup and Node update](github-and-popos-update-readiness.md#existing-pop_os-installation)

```bash
sudo apt update
sudo apt install -y libgl1 libglib2.0-0 libgomp1 tesseract-ocr tesseract-ocr-eng
tesseract --list-langs | grep -x eng
nvidia-smi
ai/.venv/bin/python ai/install-profile.py cuda --rapidocr
ai/.venv/bin/python ai/verify-cuda.py
npm run setup
npm run start:local
```

Stop at an error and inspect it before continuing. For CPU use `ai/.venv/bin/python ai/install-profile.py cpu --rapidocr` instead and skip both NVIDIA checks. Set `LOCALVISION_OCR_BACKEND=rapidocr` for the tested demo before startup. Remove Windows executable overrides on Linux. For Windows Tesseract use `winget install --id UB-Mannheim.TesseractOCR --exact --source winget`. See [OCR setup](../installation.md#vehicle-ocr-on-an-existing-workstation) for language checks and other profiles.

## Publication and private transfer

1. In GitHub Desktop review the modified files plus the new installer, launcher helper, hardware hints, two regression files and this report. Publish source, lockfile, Python requirements, migrations, tests, setup guides and `.env.example`. All seven Prisma migrations are tracked and applied locally. The manifest and lockfile agree. Git status showed no staged changes, tracked ignored files, case collisions or private data candidates. Secret-pattern matches were test fixtures. The tracked manual PDF and favicon are expected binaries.
2. Keep `.env`, databases, backups, venv, uploads, ZIPs, model weights and generated runs out of Git. Transfer privately outside the clone or under ignored storage. The [three demo files and hashes](github-and-popos-update-readiness.md#transfer-the-demonstration-privately) were rechecked. Use the portable model ZIP, CSV and JPEG. Transfer the original licensed dataset separately only if needed. For custom projects recreate matching field keys and types before importing records. Historical jobs and saved snapshots stay on the source workstation.
3. On Linux validate the trusted checkpoint using the independent weight hash, configure `license-plate` and `vehicle`, apply the Vehicle Registry template and preview the CSV before import. Inspect System Status, run Prediction on the JPEG, compare the reading with the crop, confirm or correct the candidate and reopen Results. Verify Low Memory is selected on the T500 without starting training. Retest the original ZIP with matching hashes on both computers. If it fails, retain the specific issue, size and top-level structure.
