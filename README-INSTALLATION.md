# LocalVision AI — Installation & Device Transfer Guide

For the current vehicle demonstration, use the [verified Windows workflow](docs/reports/owner-ocr-knowledge-base-refinement-report.md) and the [existing Pop!_OS update and transfer guide](docs/reports/github-and-popos-update-readiness.md).

> **Historical standalone guide.** This was drafted without access to the final source tree. Use the repository-verified [installation instructions](docs/installation.md), [README](README.md), and [owner acceptance checklist](docs/final-acceptance-checklist.md) for the proposed v1.0.0 release. Commands and example paths below are background reference if they differ.

Local-first YOLO training, evaluation and image analysis platform.

This guide covers a fresh Windows or Pop!_OS installation, moving trained models to another computer, and updating the code through GitHub. It targets 64-bit x86 computers. No cloud deployment, external database server, or model retraining is required for the existing demonstration.

> **Version scope:** Based on the December 2026 LocalVision AI implementation reports and known scripts. The original source tree was not accessible while preparing this standalone guide. The checked-out repository's `README.md`, `package.json`, `.env.example`, `ai/pyproject.toml`, `ai/requirements/` and `docs/windows-publication-and-transfer.md` are authoritative if they differ. Linux acceptance still needs to be performed on the target machine. Do not copy example credentials into a real configuration.

## 1. What runs locally?

| Component | Purpose |
| --- | --- |
| Next.js / React / TypeScript | Web dashboard and authenticated server routes |
| Better Auth | Local administrator login and sessions |
| Prisma / SQLite | Projects, metadata, job history and account records |
| Local storage | Datasets, image uploads, weights, evaluation plots and results |
| Python / FastAPI | Local AI API and job execution |
| PyTorch / Ultralytics YOLO11n | Training, evaluation and object detection |

Default addresses: web **http://127.0.0.1:3000**, AI engine **http://127.0.0.1:8000**. Keep the engine private; the browser should use the web dashboard, not call the engine directly.

## 2. Choose a hardware profile

| Profile | Example computer | Recommended device |
| --- | --- | --- |
| NVIDIA GPU | Core i7 12th-gen H, 32 GB RAM, RTX 3070 8 GB VRAM | CUDA for training and inference |
| CPU | Core i5 11th-gen U, 16 GB RAM, Intel Iris | CPU for inference and evaluation |

The CPU machine can use the `.pt` model directly. It does not need an NVIDIA driver, CUDA Toolkit, or GPU PyTorch wheel. Intel Iris is not a CUDA device. ONNX/OpenVINO acceleration is a separate optional feature, not a prerequisite. CPU training may be slow. Allow at least 15–25 GB of free disk space for installation and a small demonstration, with extra space for datasets/runs; CUDA wheels alone can require several gigabytes and additional temporary space.

## 3. Install prerequisites

### Official downloads

| Requirement | Source | Notes |
| --- | --- | --- |
| Git | https://git-scm.com/downloads | Required to clone and pull |
| GitHub Desktop (optional, Windows) | https://desktop.github.com/ | Graphical Git client |
| Node.js | https://nodejs.org/en/download | Recommended Node 22 LTS, or the version pinned in the repository; Next.js 16 requires at least Node 20.9 |
| Python | https://www.python.org/downloads/ | Use Python 3.11 for the verified project profile |
| PyTorch | https://pytorch.org/get-started/previous-versions/ | CPU or compatible CUDA wheel |
| NVIDIA driver (GPU only) | https://www.nvidia.com/en-us/drivers/ | On Windows; on Pop!_OS prefer System76-supported driver packages |

### Windows — PowerShell

Install Git, Node.js (including npm) and Python 3.11 with their installers. Enable the Python launcher/PATH options where offered. Reopen PowerShell after installation. Run these checks:

```powershell
git --version
node --version
npm.cmd --version
py -3.11 --version
```

Optional GPU check:

```powershell
nvidia-smi
```

Use `npm.cmd` instead of `npm` in Windows PowerShell to avoid the `npm.ps1` execution policy issue. Run ordinary setup commands as your normal user, not as Administrator.

### Pop!_OS / Ubuntu-based Linux — Bash

```bash
sudo apt update
sudo apt install -y git curl ca-certificates build-essential libgl1 libglib2.0-0
```

Install Node 22 LTS (or the pinned project version) from the official Node.js download page, using its Linux installation instructions. Avoid an old distribution-provided Node version.

Check if Python 3.11 packages are available for this distribution release:

```bash
apt-cache policy python3.11 python3.11-venv
```

If both packages have a candidate, install them:

```bash
sudo apt install -y python3.11 python3.11-venv
python3.11 --version
```

If unavailable, use a supported isolated Python 3.11 installation (for example a user-level managed Python interpreter using the official uv instructions at https://docs.astral.sh/uv/getting-started/installation/). After installing uv, run `uv python install 3.11`; use `uv venv --seed --python 3.11 ai/.venv` for the virtual environment step below. Do not replace the distribution's system Python. Do not use `sudo pip`.

Verify:

```bash
git --version
node --version
npm --version
```

For an NVIDIA-equipped Pop!_OS machine only, see https://support.system76.com/support/system76-driver and verify `nvidia-smi`. Skip this on Intel Iris.

## 4. Clone the source code

The project's known GitHub remote is:

```text
https://github.com/AhmadAl-Habal/Yolo-Platform.git
```

The owner must first commit and push the source to GitHub. A configured remote alone does not mean code is published. If private, use your authorized GitHub account with repository access. Use Git Credential Manager, GitHub Desktop, or SSH; never embed access tokens in clone URLs.

Windows example:

```powershell
# Choose any existing drive or parent folder on this computer.
New-Item -ItemType Directory -Force -Path 'D:\Work\Projects' | Out-Null
Set-Location -LiteralPath 'D:\Work\Projects'
git clone https://github.com/AhmadAl-Habal/Yolo-Platform.git
Set-Location -LiteralPath '.\Yolo-Platform'
```

Linux example:

```bash
mkdir -p "$HOME/Projects"
cd "$HOME/Projects"
git clone https://github.com/AhmadAl-Habal/Yolo-Platform.git
cd Yolo-Platform
```

Do not clone over an already populated project directory. Clone it once, then use `git pull` for updates. Folder names on the two machines may differ.

Verify the repository contains `package.json`, `package-lock.json`, `.env.example`, `prisma/`, `src/`, `scripts/`, `ai/`, and `docs/`. All following commands assume the project root.

## 5. Install the web app and configure local settings

### Windows

```powershell
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

### Linux

```bash
npm ci
[ -f .env ] || cp .env.example .env
nano .env
```

Use the keys defined in the current `.env.example` (do not invent variable names):

- Set the SQLite database location and storage root to valid local locations; relative paths from the supplied template are preferred where supported.
- Set the authentication base URL to the browser's actual local host and port.
- Set the engine URL to the local AI service, normally port 8000, and ensure the web and engine share the same engine authentication token.
- Generate fresh random secrets for each fresh installation where the example requires them. Use a separate value for each secret. `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` produces a random value.
- Keep `.env` out of Git and do not send its values in chat. Do not overwrite an existing working `.env`.

Initialize the local database and storage **only after confirming the configured database is the intended one**. For a fresh installation:

Windows:

```powershell
npm.cmd run db:generate
npm.cmd run db:deploy
npm.cmd run storage:init
```

Linux:

```bash
npm run db:generate
npm run db:deploy
npm run storage:init
```

These are the known repository scripts. Check `npm run` and the repository README if a script has changed. Existing databases should be backed up before applying migrations. Do not run `prisma migrate reset` or delete SQLite to fix login.

## 6. Install Python and the AI engine

Create a fresh virtual environment on each machine; never transfer `ai/.venv` from Windows to Linux or between installed Python locations.

### Windows

```powershell
py -3.11 -m venv ai\.venv
$py = '.\ai\.venv\Scripts\python.exe'
& $py -m pip install --upgrade pip
Get-ChildItem ai\requirements
```

### Linux

```bash
python3.11 -m venv ai/.venv
# Alternative, only if using uv-managed Python:
# uv venv --seed --python 3.11 ai/.venv
PY=ai/.venv/bin/python
"$PY" -m pip install --upgrade pip
ls ai/requirements
```

### Profile A — CPU (Intel Iris / no NVIDIA GPU)

Use the repository's `ai/requirements/cpu.txt` and its documented installation order. Inspect the file first. If it does not provision CPU PyTorch itself, use the known baseline below before installing the remaining requirements; if it pins different versions, follow the repository rather than mixing versions.

Windows:

```powershell
& $py -m pip install torch==2.7.1 torchvision==0.22.1 --index-url https://download.pytorch.org/whl/cpu
& $py -m pip install -r ai/requirements/cpu.txt
& $py -m pip install -e ai --no-deps
```

Linux:

```bash
"$PY" -m pip install torch==2.7.1 torchvision==0.22.1 --index-url https://download.pytorch.org/whl/cpu
"$PY" -m pip install -r ai/requirements/cpu.txt
"$PY" -m pip install -e ai --no-deps
```

### Profile B — CUDA (NVIDIA RTX)

On Windows the repository provides a CUDA setup script. Inspect `ai/install-cuda.ps1` and its requirements first. Use a normal PowerShell terminal so large wheels can finish downloading:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File '.\ai\install-cuda.ps1'
```

This scoped execution policy override applies only to the launched PowerShell process. Do not change the global execution policy. If the script's behavior differs in your version, follow the checked-out CUDA installation guide.

For Linux NVIDIA installations, use the repository's GPU profile and guide. For reference, the previously selected baseline pair is available from the official CUDA 12.8 wheel index:

```bash
"$PY" -m pip install torch==2.7.1 torchvision==0.22.1 --index-url https://download.pytorch.org/whl/cu128
```

Then install the remaining dependencies from the repository's CUDA profile (use its actual filename, as listed in `ai/requirements/`) and install the project with `"$PY" -m pip install -e ai --no-deps`. The wheel includes CUDA runtime libraries for this configuration; a compatible NVIDIA driver is required, not a separate full CUDA Toolkit for ordinary wheel-based use. Do not install the CPU profile over the CUDA profile.

### Dependency and engine checks (both profiles)

Make sure the selected profile includes web engine dependencies (`fastapi`, `uvicorn`) as well as PyTorch, Ultralytics and the remaining project dependencies. If it does not, inspect `ai/pyproject.toml` and the repository's current requirements and install the missing declared packages using their version constraints. Do not switch to arbitrary latest versions just to silence an import error.

Windows:

```powershell
& $py -m pip check
& $py -c "import torch, ultralytics, fastapi, uvicorn; print(torch.__version__); print('CUDA:', torch.cuda.is_available()); print('YOLO:', ultralytics.__version__)"
& $py -m localvision_ai.cli hardware
```

Linux:

```bash
"$PY" -m pip check
"$PY" -c "import torch, ultralytics, fastapi, uvicorn; print(torch.__version__); print('CUDA:', torch.cuda.is_available()); print('YOLO:', ultralytics.__version__)"
"$PY" -m localvision_ai.cli hardware
```

CPU: `CUDA: False` is expected. NVIDIA: expect `CUDA: True` and verify computation with the following command using the appropriate Python invocation:

```text
python -c "import torch; x=torch.ones(3,device='cuda'); print(x*2); print(torch.cuda.get_device_name(0))"
```

Replace `python` above with `& $py` on Windows or `"$PY"` on Linux. If CUDA fails, fix the driver/wheel compatibility; do not begin GPU training yet.

## 7. Create the local administrator

A fresh database has no users. Public registration is disabled. Choose a new strong private password. Run the bootstrap command once, from the project root.

Windows (compatible with Windows PowerShell 5.1):

```powershell
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$env:ADMIN_PASSWORD = ([PSCredential]::new('admin',(Read-Host 'Administrator password' -AsSecureString))).GetNetworkCredential().Password
try { npm.cmd run admin:create } finally {
  Remove-Item Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
}
```

Linux (Bash):

```bash
read -r -p 'Administrator email: ' ADMIN_EMAIL
read -r -s -p 'Administrator password: ' ADMIN_PASSWORD
printf '\n'
export ADMIN_EMAIL ADMIN_PASSWORD
npm run admin:create
unset ADMIN_EMAIL ADMIN_PASSWORD
```

If an administrator already exists, `admin:create` intentionally refuses to create another. To change the existing administrator, use `admin:reset` in place of `admin:create` with the same private input flow. The known reset command creates a backup and revokes existing sessions. Never publish real credentials.

On the second computer the credentials are independent unless you intentionally migrate the whole database. Pulling source code will not synchronize user accounts.

## 8. Transfer the existing trained model — no retraining

### What GitHub does and does not transfer

| Transferred through Git | Transferred separately or recreated |
| --- | --- |
| Source code, README, lockfiles, migrations, Python dependency declarations | SQLite, `.env`, datasets, model weights, training runs, uploads, results, virtual environments and generated caches |

For the Construction PPE demonstration, copy these known artifacts from the Windows source project:

```text
storage/files/datasets/construction-ppe-v1-import.zip
storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/
```

Copy the **entire run directory** (including `weights/best.pt`, run metadata, charts and metrics), not only the checkpoint. The imported demo run completed 50 epochs and its held-out mAP50 / mAP50–95 were 0.76689 / 0.54872. The dataset ZIP contains the annotated dataset and its split definitions. See the repository's transfer guide for the authoritative exact import manifest and expected SHA-256 values. If it lists additional files, include those as well. If a custom storage root is configured, use the corresponding directory.

Use a trusted USB drive, encrypted private transfer or another approved private channel. Preserve the relative layout. Do not publish private weights, datasets or SQLite to GitHub. Import weights only from trusted sources because some checkpoint formats may execute code at load time.

Example copying to a USB drive `E:\LocalVision-transfer` on the Windows source (change drive/path as necessary):

```powershell
$dest = 'E:\LocalVision-transfer'
New-Item -ItemType Directory -Force -Path "$dest\storage\files\datasets", "$dest\storage\files\runs" | Out-Null
Copy-Item 'storage\files\datasets\construction-ppe-v1-import.zip' "$dest\storage\files\datasets\"
Copy-Item 'storage\files\runs\yolo11n-20261220T010343Z-a5f66c2a' "$dest\storage\files\runs\" -Recurse
Get-FileHash 'storage\files\datasets\construction-ppe-v1-import.zip' -Algorithm SHA256
Get-FileHash 'storage\files\runs\yolo11n-20261220T010343Z-a5f66c2a\weights\best.pt' -Algorithm SHA256
```

On Linux, open the drive in Files or identify its actual mount path. Run the following in the destination project root (replace the variable with your actual mounted transfer directory):

```bash
TRANSFER='/media/YOUR_USER/YOUR_USB/LocalVision-transfer'
mkdir -p storage/files/datasets storage/files/runs
cp -a "$TRANSFER/storage/files/datasets/construction-ppe-v1-import.zip" storage/files/datasets/
cp -a "$TRANSFER/storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a" storage/files/runs/
sha256sum storage/files/datasets/construction-ppe-v1-import.zip
sha256sum storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt
```

If the destination is Windows, copy the same two paths into the destination clone using File Explorer or PowerShell. Ensure hashes at both ends match and verify the whole run directory was transferred. Do not overwrite an existing differing run without investigating it.

Once the database and storage are initialized and artifacts are in place, register them in the destination database:

```powershell
# Windows
npm.cmd run import:phase2
```

```bash
# Linux
npm run import:phase2
```

The existing importer was reported to be idempotent and intended for the verified 50-epoch demo. Check its output and ensure the imported model is ready. This does not automatically transfer every model you train later: use the appropriate model package/import workflow for additional models, preserving their manifests and artifacts. If the importer cannot resolve an artifact after relocation, compare the actual layout and config with `docs/windows-publication-and-transfer.md`; do not retrain to work around an import path problem.

### Optional: transfer all workspace data instead

For an exact migration of job history, custom records and uploads rather than a fresh installation, stop both services and all workers, use the repository's supported SQLite backup procedure, and transfer the consistent SQLite backup **together with** its corresponding storage tree. Restore into an empty or separately backed-up destination, preserve storage keys, configure local paths/secrets, and apply pending migrations only after checking the restored database. Never copy a live SQLite database without its required consistency procedure. Do not merge two independently modified SQLite files. This full-state route is separate from the fresh import procedure above.

## 9. Start both services

Windows:

```powershell
npm.cmd run start:local
```

Linux:

```bash
npm run start:local
```

This is the project's combined launcher. Leave the terminal open. Wait for Next.js and Uvicorn to report readiness, then open http://127.0.0.1:3000 (or the configured local port). Sign in with the locally created administrator. `Ctrl+C` stops the launcher; verify both services have stopped before maintenance. Current logs show the launcher may use Next.js development mode; a production build is a separate operation and is not required merely to launch in development. Run `npm run build` only when preparing/verifying a production build and while other instances are stopped.

## 10. Manual acceptance test (no training required)

- [ ] Web login works at the configured origin.
- [ ] Dashboard and System Status show database, storage and AI engine available.
- [ ] Construction PPE project, dataset and imported 50-epoch model appear.
- [ ] Evaluation opens saved validation/test metrics and plots.
- [ ] Upload a new construction/PPE image in Image Library and give the batch a name.
- [ ] Open Prediction Jobs, choose the imported model and uploaded image, and set Device to CPU on Intel Iris or CUDA on RTX.
- [ ] Suggested initial inference settings: confidence 0.25, IoU 0.45.
- [ ] Submit the analysis and wait for Completed.
- [ ] Open Results: verify the source image, bounding boxes, labels and confidence values.
- [ ] Restart the services and reopen the saved results.

A successful CPU inference is enough to confirm the secondary workstation can demonstrate the model; identical timing across devices is not expected.

## 11. Update the second computer after code changes

On the development machine, review changes, commit and push to the private remote. On the other machine:

1. Stop local services and any jobs. Back up important local data.
2. Check local changes; preserve work before pulling.
3. Pull the intended branch and update dependencies and migrations as needed.

Windows:

```powershell
git status -sb
git pull --ff-only
npm.cmd ci
npm.cmd run db:generate
npm.cmd run db:deploy
npm.cmd run start:local
```

Linux:

```bash
git status -sb
git pull --ff-only
npm ci
npm run db:generate
npm run db:deploy
npm run start:local
```

If Python requirements changed, reapply the relevant CPU/CUDA profile from section 6 and run `pip check` before startup. Compare `.env.example` with the existing `.env` for newly required settings rather than overwriting secrets. If `git pull --ff-only` reports diverging commits, stop and resolve them safely. Do not force-reset the destination. Git synchronizes committed code, not independently created database records, images or new models.

## 12. Troubleshooting

| Symptom | Action |
| --- | --- |
| PowerShell blocks `npm.ps1` | Use `npm.cmd` rather than `npm`. |
| `ENOENT` for package.json | Change to the actual project root first. |
| `EADDRINUSE` port 3000/8000 | Stop the old instance normally; inspect listening processes before stopping anything. |
| `ChunkLoadError` / missing Turbopack chunks | Stop both services and close old tabs; clear only the generated `.next` cache, restart, hard refresh. |
| Sign-in returns 403 | Use the configured origin; check Better Auth base URL/trusted origins and actual port. Do not disable CSRF/origin protection. |
| Sign-in returns invalid credentials | Confirm database identity, create/reset local administrator if needed. |
| AI engine disconnected | Verify launcher output, Python dependencies, port, engine URL and matching engine credentials. |
| GPU unavailable | Check `nvidia-smi`, PyTorch profile and CUDA computation test. Use CPU for Intel Iris. |
| Missing model / evaluation plots | Verify import log, storage paths, run directory and hashes. |
| Out of memory | Reduce image/batch size for future jobs; stop unnecessary GPU processes. |
| Linux permission errors | Keep the project under a user-owned location; avoid running npm/pip as root. |

Check port owners (do not terminate unknown processes):

```powershell
Get-NetTCPConnection -LocalPort 3000,8000 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort,OwningProcess
```

```bash
ss -ltnp | grep -E ':3000|:8000'
```

Clear stale Next.js cache only after the launcher is stopped, from the confirmed repository root:

```powershell
if (Test-Path .next) { Remove-Item -LiteralPath .next -Recurse -Force }
npm.cmd run start:local
```

Linux:

```bash
rm -rf -- .next
npm run start:local
```

Then use Ctrl+F5 (Windows) or Ctrl+Shift+R (Linux) in the browser. Do not delete `storage`, databases, weights or `.env` to fix a chunk error.

## 13. References and repository documentation

- Project README: `README.md`
- Artifact publication/transfer: `docs/windows-publication-and-transfer.md`
- AI implementation: `docs/reports/phase-2-real-ai-report.md` and `docs/reports/phase-3-ai-integration-report.md`
- Next.js requirements: https://nextjs.org/docs/app/getting-started/installation
- Python virtual environments: https://docs.python.org/3.11/library/venv.html
- PyTorch compatible wheel matrix: https://pytorch.org/get-started/previous-versions/
- GitHub cloning: https://docs.github.com/en/repositories/creating-and-managing-repositories/cloning-a-repository
- Pop!_OS support: https://support.system76.com/

**Installation is complete when the acceptance checklist passes on the actual destination device.**
