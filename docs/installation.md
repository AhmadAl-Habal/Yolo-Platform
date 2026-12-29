# LocalVision AI V1 installation and update

**Existing clone?** Skip fresh setup. Use the [Pop!_OS backup and update procedure](reports/v1-0-0-release-readiness.md#existing-pop_os-update) or the [Windows update procedure](#update-an-existing-installation). For offline documentation see the [approved Arabic manual and technical report](../README.md#accepted-arabic-documentation).

Run all commands from the cloned repository root. Use 64-bit Git and Node.js 24 with npm. Keep development dependencies installed for the V1 local launcher, Prisma CLI and setup scripts. Use Python 3.11 in `ai/.venv`. No global Python package installation is needed. The application binds the web and AI services to loopback (`127.0.0.1:3000` and `127.0.0.1:8000` by default). Public sign-up is disabled. Git ignores each machine’s `.env`, SQLite database and `storage/files` artifacts. Run as the local user. Keep `ALLOW_INITIAL_ADMIN_CREATION` unset. Use one `.env` and avoid shell overrides.

If port 3000 is occupied, set both `WEB_PORT=3001` and `BETTER_AUTH_URL="http://localhost:3001"` in that machine's `.env`, then start the launcher and open port 3001. The launcher rejects conflicting local ports before starting services. If running Next.js separately, its `--port` must also match the URL. Trusted development origins include only `localhost` and `127.0.0.1` on the configured port; keep these checks enabled.

| Profile | PyTorch requirements | Purpose | Verified here |
| --- | --- | --- | --- |
| Windows 11 NVIDIA CUDA | `ai/requirements/cuda.txt` | Training and inference | RTX 3070 CUDA and CPU inference |
| Windows 11 CPU | `ai/requirements/cpu.txt` | CPU inference | Code path and Windows CPU inference; fresh installation pending |
| Pop!_OS CPU | `ai/requirements/cpu.txt` | Intel CPU inference | Commands reviewed; target workstation acceptance pending |
| Pop!_OS NVIDIA | `ai/requirements/cuda.txt` | CUDA with compatible driver | T500 hardware check pending |

## Fresh Windows installation

Install Git, Node.js 24 with npm, and Python 3.11 with the `py` launcher. Verify `git --version`, `node -v`, `npm.cmd -v` and `py -3.11 -V`. Open a **fresh** clone in PowerShell. If using GitHub Desktop, skip the clone block.

```powershell
git clone https://github.com/AhmadAl-Habal/Yolo-Platform.git localvision-ai
if ($LASTEXITCODE -ne 0) { throw 'Clone failed.' }
Set-Location -LiteralPath .\localvision-ai
```

Install the locked Node dependencies and generate unique secrets for this workstation.

```powershell
if ((Test-Path '.env') -or (Test-Path 'ai\.venv') -or (Test-Path 'storage\localvision.db')) { throw 'Use the existing installation update.' }
npm.cmd ci --include=dev
if ($LASTEXITCODE -ne 0) { throw 'Resolve the Node install error.' }
py -3.11 -m venv ai\.venv
if ($LASTEXITCODE -ne 0) { throw 'Check the Python 3.11 launcher.' }
$authSecret = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$engineToken = node -p "require('node:crypto').randomBytes(32).toString('hex')"
if (!$authSecret -or !$engineToken) { throw 'Check Node.js before continuing.' }
(Get-Content -LiteralPath '.env.example') -replace '^BETTER_AUTH_SECRET=.*$', "BETTER_AUTH_SECRET=$authSecret" -replace '^AI_ENGINE_TOKEN=.*$', "AI_ENGINE_TOKEN=$engineToken" | Set-Content -LiteralPath '.env' -Encoding ascii
Remove-Variable authSecret,engineToken
```

Enter `cuda` for NVIDIA or `cpu` for CPU-only use. The installer checks the selected build and installs the shared requirements.

```powershell
$py = '.\ai\.venv\Scripts\python.exe'
$profileName = Read-Host 'Choose cpu or cuda'
& $py ai/install-profile.py $profileName
if ($LASTEXITCODE -ne 0) { throw 'Resolve the Python setup error before continuing.' }
npm.cmd run setup
if ($LASTEXITCODE -ne 0) { throw 'Inspect setup before creating the administrator.' }
```

The CUDA profile must pass a synchronized matrix calculation. The CPU profile verifies CPU-only wheels. `setup` generates Prisma Client, creates a database only if absent, applies tracked migrations, and initializes local storage. For a fresh database, create the first administrator with a 12–128 character password; the command refuses to create another account if one exists:

```powershell
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$securePassword = Read-Host 'Administrator password' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm.cmd run admin:create
  if ($LASTEXITCODE -ne 0) { throw 'Resolve the administrator creation error.' }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  Remove-Item Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable securePassword,passwordPointer -ErrorAction SilentlyContinue
}
npm.cmd run start:local
```

Open `http://localhost:3000/sign-in`. Ctrl+C stops both local services. To diagnose startup independently, run `npm.cmd run start:engine` and `npm.cmd run dev -- --hostname 127.0.0.1 --port 3000` in separate PowerShell windows.

## Fresh Pop!_OS installation

Install Git, Node.js 24, and Python 3.11 using the commands below. The [`uv` installer](https://docs.astral.sh/uv/getting-started/installation/) provides the isolated Python version; the NodeSource script is its [official Debian setup](https://github.com/nodesource/distributions). Use an authorized GitHub account for the clone. Skip installers that are already satisfied. Review the vendor installers before running them. Use Bash on x86-64. Stop on any error.

```bash
(
  set -euo pipefail
  sudo apt update
  glib=libglib2.0-0
  if apt-cache show libglib2.0-0t64 >/dev/null 2>&1; then glib=libglib2.0-0t64; fi
  sudo apt install -y git curl ca-certificates openssl libgl1 libgomp1 "$glib" build-essential python3
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt install -y nodejs
  curl -LsSf https://astral.sh/uv/install.sh | sh
  node -v
  npm -v
)
```

In a new parent folder clone once, then run the installation block inside the new checkout. If you already cloned through Git, open that directory and skip the clone command.

```bash
git clone 'https://github.com/AhmadAl-Habal/Yolo-Platform.git' localvision-ai && cd localvision-ai
```

```bash
(
set -euo pipefail
umask 077
test ! -e .env
test ! -e ai/.venv
test ! -e storage/localvision.db
"$HOME/.local/bin/uv" python install 3.11
"$HOME/.local/bin/uv" venv --seed --python 3.11 ai/.venv
npm ci --include=dev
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
py=ai/.venv/bin/python
read -r -p 'Choose cpu or cuda: ' profile
"$py" ai/install-profile.py "$profile"
npm run setup
)
```

Choose `cpu` for reliable CPU inference, including on the T500 workstation. Choose `cuda` only to request the NVIDIA wheel download. After successful setup, create the administrator only on a fresh database.

```bash
(
set -e
read -r -p 'Administrator email: ' ADMIN_EMAIL
read -r -s -p 'Administrator password: ' ADMIN_PASSWORD; printf '\n'
export ADMIN_EMAIL ADMIN_PASSWORD
npm run admin:create
unset ADMIN_EMAIL ADMIN_PASSWORD
npm run start:local
)
```

Open `http://localhost:3000/sign-in`. The launcher uses `ai/.venv/bin/python`. Confirm the selected profile in System Status. Stop both services with Ctrl+C after jobs finish. On later launches run `npm run start:local` only.

## Switch or verify PyTorch on an existing machine

Finish active jobs and stop both services with Ctrl+C. Use the update section first if the clone is behind. Keep the local database, storage, administrator and `.env`. Run these commands from the clone root using its Python 3.11 virtual environment. The profile installer uses the selected wheel index first, retains both exact build labels while installing the shared requirements, then installs the local engine and runs checks. Startup never installs dependencies.

**Windows PowerShell**

```powershell
$py = '.\ai\.venv\Scripts\python.exe'
& $py -c "import sys,torch; print(sys.executable, torch.__version__, torch.version.cuda)"
$profileName = Read-Host 'Choose cpu or cuda'
& $py ai/install-profile.py $profileName
if ($LASTEXITCODE -ne 0) { throw 'Inspect the failed check before startup.' }
npm.cmd run start:local
```

**Pop!_OS Bash, optional switch from CPU to CUDA**

```bash
py=ai/.venv/bin/python
"$py" -c 'import sys,torch; print(sys.executable, torch.__version__, torch.version.cuda)'
nvidia-smi
"$py" ai/install-profile.py cuda && npm run start:local
```

To deliberately install CPU-only PyTorch use `ai/.venv/bin/python ai/install-profile.py cpu && npm run start:local` instead. Skip `nvidia-smi` on CPU. To verify without installing, append `--check-only` to the profile command, for example `& $py ai/install-profile.py cuda --check-only` or `"$py" ai/install-profile.py cpu --check-only`. Add `--rapidocr` to install or check the optional OCR profile in the same operation.

Verify CUDA independently with `& $py ai/verify-cuda.py` on Windows or `"$py" ai/verify-cuda.py` on Linux. Expect `2.7.1+cu128`, runtime 12.8, the device name, `cuda_available: true` and `tensor_check: 32768.0`. CPU-only PyTorch reports `2.7.1+cpu` and runtime `None`. A working driver alone cannot enable CUDA in that build. These profiles use [PyTorch's 2.7.1 wheel channels](https://pytorch.org/get-started/previous-versions/#v271). An unqualified version pin can retain the other build under [Python version matching rules](https://packaging.python.org/en/latest/specifications/version-specifiers/#version-matching).

If GPU execution fails with the CUDA build, check driver compatibility and available GPU memory. Close other GPU applications and retry the verifier. Select CPU explicitly if necessary. System Status probes the first visible GPU in a short-lived child, caching success for 90 seconds and failure for 10 seconds. Workers check execution again. For 2 GiB use YOLO11n with **Low Memory**. Even small jobs can exceed available memory, particularly during validation. Do not restart a failed job with unchanged settings if the device is full.

A failed `pip check` names the package with an unmet requirement. The extra EasyOCR package on the original Windows machine asks for `opencv-python-headless`. Neither belongs to the V1 profiles. Avoid layering a second OpenCV distribution over the pinned `opencv-python`. Check the reported package and environment before making changes. RapidOCR and Tesseract do not require EasyOCR.

## Vehicle OCR on an existing workstation

Choose a backend in the existing local `.env`. Restart services after changes. The engine reads the launcher's configuration. Standalone Python diagnostics see shell variables only.

| Backend | Dependencies | Setting |
| --- | --- | --- |
| Tesseract | Executable and English data | `LOCALVISION_OCR_BACKEND=tesseract` |
| RapidOCR, used for the pickup demo | Optional Python requirements with CPU ONNX Runtime and bundled models | `LOCALVISION_OCR_BACKEND=rapidocr` |
| Independent readings | Both stacks | `LOCALVISION_OCR_BACKEND=consensus` |

**Windows** — run the commands for the selected backend. For Tesseract set `LOCALVISION_TESSERACT="C:/Program Files/Tesseract-OCR/tesseract.exe"` if installed there.

```powershell
# Tesseract only or consensus
winget install --id UB-Mannheim.TesseractOCR --exact --source winget
& 'C:\Program Files\Tesseract-OCR\tesseract.exe' --list-langs
# RapidOCR only or consensus
& '.\ai\.venv\Scripts\python.exe' -m pip install -r ai/requirements/ocr-experimental.txt
& '.\ai\.venv\Scripts\python.exe' -c "from rapidocr_onnxruntime import RapidOCR; RapidOCR(); print('RapidOCR initialized')"
```

**Pop!_OS** — remove any Windows path override. Use `LOCALVISION_TESSERACT=/usr/bin/tesseract` if that is the path printed below, or leave it unset to search PATH.

```bash
sudo apt update
glib=libglib2.0-0
if apt-cache show libglib2.0-0t64 >/dev/null 2>&1; then glib=libglib2.0-0t64; fi
sudo apt install -y libgl1 "$glib" libgomp1
# Tesseract only or consensus
sudo apt install -y tesseract-ocr tesseract-ocr-eng
command -v tesseract
tesseract --list-langs | grep -x eng
# RapidOCR only or consensus
ai/.venv/bin/python -m pip install -r ai/requirements/ocr-experimental.txt
ai/.venv/bin/python -c "from rapidocr_onnxruntime import RapidOCR; RapidOCR(); print('RapidOCR initialized')"
```

Look for `eng` in the language list. If the distribution uses the newer GLib package name, use `libglib2.0-0t64` in place of `libglib2.0-0`. System Status checks dependency presence. Verify actual recognition with the [private demo transfer and checksums](reports/github-and-popos-update-readiness.md#transfer-the-demonstration-privately). Compare the crop to the proposed identifier, correct it if needed and explicitly confirm the candidate. OCR confidence is independent of detection confidence and record correctness.

## Dataset ZIP troubleshooting

Use one complete unencrypted Store or Deflate ZIP, up to 512 MiB, 20,000 files, 64 MiB per file and 2 GiB expanded. UTF-8 filenames are supported. A common folder around `data.yaml` or `data.yml`, the splits and metadata is accepted. Supported layouts include `train/images`, `valid/images` or `val/images`, and `images/train`, `images/val` with corresponding labels. Keep labels paired by stem and case. A standard Roboflow `../train/images` reference resolves inside the dataset only. The importer retains the original ZIP. Re-import a corrected version of an earlier invalid dataset. No existing versions are rewritten.

```powershell
& '.\ai\.venv\Scripts\python.exe' -m zipfile -t .\dataset.zip
Get-FileHash .\dataset.zip -Algorithm SHA256
```

```bash
ai/.venv/bin/python -m zipfile -t ./dataset.zip
sha256sum ./dataset.zip
df -h storage/files
ls -ld storage/files storage/files/datasets
test -w storage/files/datasets && echo writable
```

Compare hashes across machines. If the end record is missing or integrity fails, finish the transfer or export the ZIP again. A web page saved as a ZIP cannot be imported. If integrity passes, retry directly on localhost and check the specific archive or write error. The upload is buffered in memory. Allow disk space for both the original and the extracted files. Check the configured storage root if overridden. Run as the owning account, never as root. Report the exact error code, archive size, hash and top-level structure if a valid ZIP still fails.

## Optional Knowledge Base integration

V1 starts with record matching hidden. Configure the plate and vehicle classes on a compatible validated model in Model Registry. Both modes support the crop, OCR text, confidence, engine, retry and saved Results. The OCR dependencies above are independent of record matching.

For the vehicle record demo, use **Settings → Optional Features → Knowledge Base Integration**. The preference persists in this browser for the same protocol, host and port. Enable it separately on another machine. Disabling it hides the frontend, including saved links and bookmarked record pages. It leaves stored data, permissions and backend processing unchanged. Never rely on this switch to restrict API access. No schema change, Python installation or restart is required for the switch.

## Private transfer

Git carries the source, schema, migrations, dependency pins, scripts, tests, `.env.example` and reviewed documentation. Each workstation owns its credentials, administrator, SQLite database, virtual environment, models and files. Never exchange a live database or copy a Windows virtual environment to Linux. Transfer only permitted data over a private channel.

1. **Datasets** — download the retained original ZIP from Datasets, or locate the original licensed ZIP for an older import. To move predictions, use the YOLO dataset export and review the proposed labels. Compare `Get-FileHash -Algorithm SHA256 .\dataset.zip` with `sha256sum dataset.zip`. In the destination project import the ZIP, check the split counts, class order and sample annotations. Keep licensing and attribution. A prediction export is not independent ground truth.
2. **Models** — in Model Registry export a portable package. Record the trusted source checkpoint SHA-256 independently. Compare archive hashes after transfer, then **Import package** in the destination project. An administrator must check the source digest and ordered classes, enter the **Trusted SHA-256 checksum** and **Validate checkpoint** using the running engine. Only do this for a trusted source. Check the resulting model, available validation and test artifacts and a CPU Quick Test. Packages do not transfer accounts, datasets, complete historical jobs, saved results or Knowledge Base data. Recheck OCR roles and options locally.
3. **Fictional vehicle demo** — enable **Settings → Optional Features → Knowledge Base Integration** on both machines. Export only fictional records as UTF-8 CSV. On the receiving project apply the Vehicle Registry template or reproduce the source field keys, types and options. Preview and import valid rows once. Search the identifier first to avoid duplicates. Set the model's vehicle and plate classes, process the separately transferred image, compare the reading with the crop and confirm or correct the candidate. Save and reopen it. See [private pickup bundle and hashes](reports/github-and-popos-update-readiness.md#transfer-the-demonstration-privately).
4. **Complete Construction PPE experiment** — follow the [file list and registration instructions](../README.md#transfer-and-register-the-completed-50-epoch-experiment) for this specific 50-epoch run. Use the documented relative paths and hashes. No retraining is needed.

## Demo and existing model

The [academic demo guide](academic-demo-guide.md) describes a read-only preview (`npm run demo:setup`) and an explicit `npm run demo:setup -- --apply` that creates a separate demo project. First transfer the licensed dataset ZIP and completed run bundle into the [exact relative paths and checksums in README](../README.md#transfer-and-register-the-completed-50-epoch-experiment), then run `npm run import:phase2` (`npm.cmd` on Windows). This registers the 50-epoch model, ordered 12-class mapping, and existing validation/test artifacts without training. Alternatively, import a portable model package in Model Registry, supply the independently recorded source checksum, validate the checkpoint with the engine, then run inference. A package alone does not transfer the dataset or Knowledge Base.

After installation, follow the [acceptance checklist](final-acceptance-checklist.md). System Status must show both services and the local database/storage. Sign in, inspect the imported model and validation versus test metrics, then run a single-image Quick Test. An offline engine is shown as unavailable, not as fabricated results.

## Update an existing installation

**Pop!_OS** — use the [complete existing-clone commands](reports/v1-0-0-release-readiness.md#existing-pop_os-update). They back up first and preserve the active Python profile. Do not use the fresh installation instructions.

**Windows** — finish jobs, stop both services with Ctrl+C, and keep a private backup of `.env` and `storage/files` or your custom storage root. Open PowerShell in the existing clone on `main` after the owner publishes. Confirm the expected `origin` in GitHub Desktop. The following block uses the local backup utility before fetching. Keep the verified copy off the machine too.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Check branch and save local work.' }
  if ((git rev-parse --abbrev-ref --symbolic-full-name '@{u}') -ne 'origin/main') { throw 'Check upstream.' }
  $before = git rev-parse HEAD
  Write-Output "Previous commit $before"
  & .\node_modules\.bin\tsx.cmd scripts/backup-db.ts
  if ($LASTEXITCODE -ne 0) { throw 'Backup failed. Stop here.' }
  git fetch --no-tags origin main
  if ($LASTEXITCODE -ne 0) { throw 'Check access to origin.' }
  git cat-file -e 'FETCH_HEAD:src/app/api/jobs/[id]/logs/route.ts'
  if ($LASTEXITCODE -ne 0) { throw 'Wait for the final V1 commit.' }
  git merge --ff-only --no-overwrite-ignore FETCH_HEAD
  if ($LASTEXITCODE -ne 0) { throw 'Preserve local work and inspect the branch.' }
  git diff --quiet $before HEAD -- package.json package-lock.json
  $changed = $LASTEXITCODE -ne 0
  npm.cmd ls --depth=0 | Out-Null
  if ($changed -or $LASTEXITCODE -ne 0) {
    npm.cmd ci --include=dev
    if ($LASTEXITCODE -ne 0) { throw 'Resolve Node dependency errors.' }
  }
  git diff --name-only $before HEAD -- ai/requirements ai/pyproject.toml
  npm.cmd run setup
  if ($LASTEXITCODE -ne 0) { throw 'Inspect migration status before continuing.' }
  & .\node_modules\.bin\prisma.cmd migrate status
  if ($LASTEXITCODE -ne 0) { throw 'Check the migration error and keep the backup.' }
  npm.cmd run start:local
}
```

No reinstall of a working Python profile is required. If the Python inputs changed, verify your selected profile below before starting jobs. The [administrator reset guide](windows-publication-and-transfer.md) covers credential changes. Never run `admin:create` to update an existing account.

### Offline backup fallback

Only if the existing Linux checkout lacks `tsx`, its native SQLite binding or `scripts/backup-db.ts`. Stop the services. Verify locally that `DATABASE_URL` is `file:../storage/localvision.db`. If different, replace the source below with the actual path resolved relative to `prisma/`. Default destination is a fresh directory in your home folder. Run from the clone root.

```bash
ai/.venv/bin/python - <<'PY'
import os, pathlib, sqlite3, tempfile
os.umask(0o077)
src = pathlib.Path("storage/localvision.db").resolve(strict=True)
dest = pathlib.Path(tempfile.mkdtemp(prefix="localvision-sqlite-", dir=pathlib.Path.home())) / "backup.db"
a = sqlite3.connect(src.as_uri() + "?mode=ro", uri=True)
b = sqlite3.connect(dest)
try:
    a.backup(b)
    if b.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
        raise SystemExit("Backup failed integrity check")
finally:
    b.close()
    a.close()
print("Verified SQLite backup", dest)
PY
```

Only after a verified backup, rerun the [normal update](reports/v1-0-0-release-readiness.md#back-up-and-fast-forward) with the three lines starting at `test -x ./node_modules/.bin/tsx` through the invocation of `scripts/backup-db.ts` replaced by `echo "Offline backup verified"`. If tools were missing, run `npm ci --include=dev` immediately after the fast-forward. Do not try to solve a failed integrity check this way.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Engine unavailable | Start from the clone root. Check the shared `.env`, matching `AI_ENGINE_PORT` and `AI_ENGINE_URL`, token length and `ai/.venv` interpreter. |
| Address already in use | Stop the old local process or set aligned `WEB_PORT`/`BETTER_AUTH_URL` and `AI_ENGINE_PORT`/`AI_ENGINE_URL`. Trusted local auth origins cover only the configured web port. |
| CUDA unavailable | Check NVIDIA driver and CUDA wheel profile; use CPU on non-NVIDIA hardware. |
| Database migration fails | Keep the backup, inspect the local Prisma CLI with `migrate status`, and resolve the specific error before restarting. Never reset an existing database to fix installation. |
| Transferred model unavailable | Check exact relative file paths and SHA-256, run `import:phase2` or validate the portable package with the running engine. |
| Older dataset ZIP cannot download | Earlier imports did not retain the original ZIP; extracted files and labels remain available. New imports retain it. |
| Native SQLite module fails | Use the workstation’s own Node installation and `npm ci --include=dev` after a backup. Do not move `node_modules` between platforms. |
| Sign-in fails on loopback | Use the configured origin consistently. Restart after changing both port settings. `start:local` runs the development web server locally. Production mode requires secure cookies and an HTTPS deployment. |
| OCR unavailable | Check the chosen backend and executable path or initialize RapidOCR in the exact `ai/.venv`. Restart after editing `.env`. |
| Database looks empty | Stop. Inspect the original `DATABASE_URL` relative to `prisma/` and `STORAGE_ROOT` relative to the clone. Do not create another administrator or reset the database. |
