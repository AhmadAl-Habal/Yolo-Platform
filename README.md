# LocalVision AI

LocalVision AI is a local object detection platform. Next.js manages projects, datasets, models, authentication, and saved results. The FastAPI engine runs YOLO11 training, evaluation, and inference. Public registration is disabled.

The installation profiles are **Windows 11 with NVIDIA CUDA** for training and inference, and **Pop!_OS on Intel hardware with CPU-only PyTorch** for inference. The Pop!_OS profile still needs acceptance testing on that workstation. Run commands from the repository root. Each computer keeps its own `.env`, SQLite database, virtual environment, and `storage/files` directory.

## Windows 11: install and start

Install Node.js 24 with npm, Python 3.11 with the `py` launcher, and GitHub Desktop. Clone the private repository, then open PowerShell in the clone. These commands work when the path contains spaces or Unicode characters.

```powershell
npm.cmd ci
py -3.11 -m venv ai\.venv
Copy-Item -LiteralPath '.env.example' -Destination '.env'
$authSecret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$engineToken = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
(Get-Content -LiteralPath '.env') -replace '^BETTER_AUTH_SECRET=.*$', "BETTER_AUTH_SECRET=$authSecret" -replace '^AI_ENGINE_TOKEN=.*$', "AI_ENGINE_TOKEN=$engineToken" | Set-Content -LiteralPath '.env'
Remove-Variable authSecret,engineToken
```

Install the CUDA wheel profile on the NVIDIA workstation:

```powershell
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\cuda.txt'
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\app.txt'
& '.\ai\.venv\Scripts\python.exe' -m pip install -e 'ai' --no-deps
& '.\ai\.venv\Scripts\python.exe' -m pip check
& '.\ai\.venv\Scripts\python.exe' -c 'import torch; print(torch.__version__, torch.cuda.is_available())'
npm.cmd run setup
```

`setup` creates an empty SQLite file only on a fresh install, applies tracked Prisma migrations, and creates storage directories. It leaves an existing database intact. If this computer already has the application installed, retain its `.env`, database, and `storage/files` and use the update commands below.

For a **fresh** database only, create its administrator. The password must be 12–128 characters. The bootstrap command refuses to run once an account exists.

```powershell
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$securePassword = Read-Host 'Administrator password' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm.cmd run admin:create
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  Remove-Item Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable securePassword,passwordPointer -ErrorAction SilentlyContinue
}
```

Start both services and open `http://localhost:3000/sign-in`:

```powershell
npm.cmd run start:local
```

Ctrl+C stops the launcher. The engine binds to `127.0.0.1:8000`; Next.js binds to `127.0.0.1:3000`. The launcher selects `ai\.venv\Scripts\python.exe` on Windows. For separate processes, run `npm.cmd run start:engine` and `npm.cmd run dev -- --hostname 127.0.0.1 --port 3000` in two PowerShell windows. See the [Windows installation and transfer guide](docs/windows-publication-and-transfer.md) for more detail.

## Pop!_OS: install and start

Clone the private repository. Replace the URL below with its actual URL. These Bash commands install Node.js 24, a managed Python 3.11 interpreter, and a virtual environment; the Python version is independent of the Pop!_OS system Python. [NodeSource](https://github.com/nodesource/distributions/blob/master/scripts/deb/setup_24.x) provides the Debian Node.js 24 package, and [uv](https://docs.astral.sh/uv/getting-started/installation/) provisions Python 3.11.

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
curl -LsSf https://astral.sh/uv/install.sh | sh
git clone 'https://github.com/OWNER/REPOSITORY.git' localvision-ai
cd localvision-ai
node --version
npm --version
"$HOME/.local/bin/uv" python install 3.11
"$HOME/.local/bin/uv" venv --seed --python 3.11 ai/.venv
npm ci
```

Create local secrets and install [CPU-only PyTorch 2.7.1 wheels](https://pytorch.org/get-started/previous-versions/) followed by the application's Python dependencies. The virtual environment has `pip`; no activation is needed.

```bash
cp .env.example .env
ai/.venv/bin/python - <<'PY'
from pathlib import Path
from secrets import token_hex
p = Path('.env')
text = p.read_text(encoding='utf-8')
text = text.replace('BETTER_AUTH_SECRET=""', f'BETTER_AUTH_SECRET="{token_hex(32)}"')
text = text.replace('AI_ENGINE_TOKEN=""', f'AI_ENGINE_TOKEN="{token_hex(32)}"')
p.write_text(text, encoding='utf-8')
PY
chmod 600 .env
ai/.venv/bin/python -m pip install -r ai/requirements/cpu.txt
ai/.venv/bin/python -m pip install -r ai/requirements/app.txt
ai/.venv/bin/python -m pip install -e ai --no-deps
ai/.venv/bin/python -m pip check
ai/.venv/bin/python -c 'import torch; print(torch.__version__, torch.cuda.is_available())'
npm run setup
```

On this workstation, `torch.cuda.is_available()` should be `False`; select **CPU** in Inference Studio. The Linux launcher selects `ai/.venv/bin/python`. For a fresh database, create its administrator without putting the password in shell history:

```bash
read -r -p 'Administrator email: ' ADMIN_EMAIL
read -r -s -p 'Administrator password: ' ADMIN_PASSWORD; printf '\n'
export ADMIN_EMAIL ADMIN_PASSWORD
npm run admin:create
unset ADMIN_EMAIL ADMIN_PASSWORD
npm run start:local
```

Open `http://localhost:3000/sign-in`. Ctrl+C stops both services. For separate processes, use `npm run start:engine` and `npm run dev -- --hostname 127.0.0.1 --port 3000` in two terminals. FastAPI starts workers with the current Python interpreter and a separate process session on Linux, allowing saved jobs to be reconciled after an engine restart.

## Transfer and register the completed 50-epoch experiment

After installation on the second computer, copy these existing files by removable drive or private transfer into the **same relative paths** in the clone. Keep filenames and directories exactly as shown. Do not put the bundle in Git. The ZIP contains the 800/100/100 image splits, labels, 12-class mapping, and CC BY 4.0 license. The manifest contains the model class mapping and checkpoint checksum. The Evaluation page uses the JSON files and three plot images.

| Relative path under `storage/files` | Purpose |
| --- | --- |
| `datasets/construction-ppe-v1-import.zip` | Licensed YOLO dataset package |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/run.json` | Completed 50-epoch run metadata |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/manifest.json` | Checkpoint hash and class mapping |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt` | Trained YOLO11n model |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-val/evaluation.json` | Validation metrics |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-test/evaluation.json` | Independent test metrics |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/results.png` | Training curves |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/confusion_matrix.png` | Confusion matrix |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/BoxPR_curve.png` | Precision-recall curve |

Check SHA-256 before importing. The expected ZIP hash is `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`; the expected `best.pt` hash is `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`.

```powershell
# Windows, from the destination clone:
Get-FileHash 'storage\files\datasets\construction-ppe-v1-import.zip' -Algorithm SHA256
Get-FileHash 'storage\files\runs\yolo11n-20261220T010343Z-a5f66c2a\weights\best.pt' -Algorithm SHA256
npm.cmd run import:phase2
```

```bash
# Pop!_OS, from the destination clone:
sha256sum storage/files/datasets/construction-ppe-v1-import.zip
sha256sum storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt
npm run import:phase2
```

`import:phase2` verifies the checkpoint hash and completed run, imports the dataset, and registers the model in the destination's local SQLite database. It writes destination-local model and dataset paths. Historical run JSON retains Windows provenance paths, which are not used for Linux inference. The command does not retrain or transfer the old database. It can be rerun without duplicate dataset or model records. Retain the source dataset's license and attribution when transferring it.

## Pull updates without replacing local data

The root `.gitignore` excludes `.env`, SQLite databases and backups, `storage/files`, datasets, weights, uploads, runs, generated evaluation artifacts, `.venv`, `node_modules`, and `.next`. `.env.example`, migrations, package lockfile, Python requirements, source, setup scripts, docs, and tests are publication files. **Before the first commit**, verify that no local data is staged or tracked; ignore rules cannot protect a file already committed. Do not use `git clean -fdx`, reset a database, or copy the first computer's `.env` over the second computer's.

For updates, stop the services, pull in GitHub Desktop on Windows or run `git pull --ff-only` on Pop!_OS, then apply dependencies and migrations. `setup` applies pending migrations while retaining an existing database. Reinstall the selected Python profile only when its requirements change. Keep the transferred bundle under `storage/files`.

```powershell
# Windows, after Pull in GitHub Desktop:
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

```bash
# Pop!_OS:
git pull --ff-only
npm ci
npm run setup
npm run start:local
```

If a Python requirement file changes, rerun the three `pip install` commands for that computer's profile before startup. Existing credentials stay in the ignored `.env` and SQLite database. To change existing administrator credentials on Windows, use `npm.cmd run admin:reset` with masked prompts as described in the [administrator guide](docs/windows-publication-and-transfer.md); do not run `admin:create` again.

## Manual acceptance checklist

- [ ] Sign in as the administrator; open Dashboard and System Status, and confirm the AI engine is ready.
- [ ] Import and preview a dataset; confirm split counts, images, labels, and class names.
- [ ] Register the transferred 50-epoch model; inspect validation and independent test metrics and plots in Evaluation.
- [ ] Run inference on one image and a batch; check boxes, class names, confidence, object counts, and saved JSON predictions.
- [ ] Reopen saved results and annotated images.
- [ ] Inspect training settings and progress on the NVIDIA workstation; start and cancel a short owner-controlled job if desired.
- [ ] Restart the application; confirm the administrator, projects, datasets, models, and results persist.
- [ ] On Pop!_OS, select CPU and run inference with the transferred model; record the actual device and latency there.

## Checks and limits

`npm run typecheck`, `npm run lint`, `npm test`, and `ai/.venv/bin/python -m pytest ai/tests` check code on Linux; use `npm.cmd` and `ai\.venv\Scripts\python.exe` on Windows. The combined launcher binds both services to loopback. ONNX and OpenVINO are not part of this delivery. Model inference on Pop!_OS must be measured by the owner; Windows CPU results do not establish Linux performance.

See the [Phase 3 integration report](docs/reports/phase-3-ai-integration-report.md), [AI engine contract](docs/ai-engine-contract.md), and [database schema](docs/database-schema.md).
