# LocalVision AI installation and update

Run all commands from the cloned repository root. Install Git and Node.js 24 with npm first. Use Python 3.11 in `ai/.venv`; no global Python package installation is needed. The application binds the web and AI services to loopback (`127.0.0.1:3000` and `127.0.0.1:8000` by default). Public sign-up is disabled. Each machine has its own `.env`, SQLite database, and `storage/files` artifacts; these are ignored by Git.

If port 3000 is occupied, set both `WEB_PORT=3001` and `BETTER_AUTH_URL="http://localhost:3001"` in that machine's `.env`, then start the launcher and open port 3001. The launcher rejects conflicting local ports before starting services. If running Next.js separately, its `--port` must also match the URL. Trusted development origins include only `localhost` and `127.0.0.1` on the configured port; keep these checks enabled.

| Profile | PyTorch requirements | Purpose | Verified here |
| --- | --- | --- | --- |
| Windows 11 NVIDIA CUDA | `ai/requirements/cuda.txt` | Training and inference | RTX 3070 CUDA and CPU inference |
| Windows 11 CPU | `ai/requirements/cpu.txt` | CPU inference | Code path and Windows CPU inference; fresh installation pending |
| Pop!_OS CPU | `ai/requirements/cpu.txt` | Intel CPU inference | Commands reviewed; target workstation acceptance pending |

## Fresh Windows installation

Install Node.js 24, Git, and Python 3.11 with the `py` launcher. Clone the private repository with GitHub Desktop or Git, and open PowerShell in the clone. Generate new local secrets:

```powershell
npm.cmd ci
py -3.11 -m venv ai\.venv
Copy-Item -LiteralPath '.env.example' -Destination '.env'
$authSecret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$engineToken = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
(Get-Content -LiteralPath '.env') -replace '^BETTER_AUTH_SECRET=.*$', "BETTER_AUTH_SECRET=$authSecret" -replace '^AI_ENGINE_TOKEN=.*$', "AI_ENGINE_TOKEN=$engineToken" | Set-Content -LiteralPath '.env'
Remove-Variable authSecret,engineToken
```

Choose exactly one wheel profile in the new environment, then install the shared Python dependencies:

```powershell
# NVIDIA CUDA workstation:
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\cuda.txt'
# OR Windows CPU workstation:
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\cpu.txt'

& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\app.txt'
& '.\ai\.venv\Scripts\python.exe' -m pip install -e 'ai' --no-deps
& '.\ai\.venv\Scripts\python.exe' -m pip check
& '.\ai\.venv\Scripts\python.exe' -c 'import torch; print(torch.__version__, torch.cuda.is_available())'
npm.cmd run setup
```

On CUDA, the last Python command should print `True`; on CPU it should print `False`. `setup` generates Prisma Client, creates a database only if absent, applies tracked migrations, and initializes local storage. For a fresh database, create the first administrator with a 12–128 character password; the command refuses to create another account if one exists:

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
npm.cmd run start:local
```

Open `http://localhost:3000/sign-in`. Ctrl+C stops both local services. To diagnose startup independently, run `npm.cmd run start:engine` and `npm.cmd run dev -- --hostname 127.0.0.1 --port 3000` in separate PowerShell windows.

## Fresh Pop!_OS CPU installation

Install Git, Node.js 24, and Python 3.11 using the commands below. The [`uv` installer](https://docs.astral.sh/uv/getting-started/installation/) provides the isolated Python version; the NodeSource script is its [official Debian setup](https://github.com/nodesource/distributions). Clone using the actual private repository URL supplied by the owner.

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
curl -LsSf https://astral.sh/uv/install.sh | sh
git clone 'https://github.com/OWNER/REPOSITORY.git' localvision-ai
cd localvision-ai
"$HOME/.local/bin/uv" python install 3.11
"$HOME/.local/bin/uv" venv --seed --python 3.11 ai/.venv
npm ci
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

`torch.cuda.is_available()` should print `False`. For a fresh database:

```bash
read -r -p 'Administrator email: ' ADMIN_EMAIL
read -r -s -p 'Administrator password: ' ADMIN_PASSWORD; printf '\n'
export ADMIN_EMAIL ADMIN_PASSWORD
npm run admin:create
unset ADMIN_EMAIL ADMIN_PASSWORD
npm run start:local
```

Open `http://localhost:3000/sign-in`. The launcher finds `ai/.venv/bin/python` itself. Choose CPU for inference. The owner must verify performance on the actual Intel machine.

## Vehicle OCR on an existing workstation

Use the [Pop!_OS update and private transfer instructions](reports/github-and-popos-update-readiness.md) for a working Intel installation. Keep its database, administrator, local secrets and Python 3.11 environment. The guide covers verified backup, CPU dependencies, optional OCR packages, migration checks, model validation and the pickup test. The [vehicle review report](reports/owner-ocr-knowledge-base-refinement-report.md) documents the expected review flow.

On a new installation the base application can run without OCR. After the shared Python dependencies, install the optional `ai/requirements/ocr-experimental.txt` profile in the same virtual environment to enable RapidOCR. Set `LOCALVISION_OCR_BACKEND=rapidocr` in the local .env and restart both services. The Windows command for an environment that needs the package is `& '.\ai\.venv\Scripts\python.exe' -m pip install -r ai/requirements/ocr-experimental.txt`. For Tesseract or consensus, install Tesseract with English data and configure an executable on this machine or put it on PATH.

## Demo and existing model

The [academic demo guide](academic-demo-guide.md) describes a read-only preview (`npm run demo:setup`) and an explicit `npm run demo:setup -- --apply` that creates a separate demo project. First transfer the licensed dataset ZIP and completed run bundle into the [exact relative paths and checksums in README](../README.md#transfer-and-register-the-completed-50-epoch-experiment), then run `npm run import:phase2` (`npm.cmd` on Windows). This registers the 50-epoch model, ordered 12-class mapping, and existing validation/test artifacts without training. Alternatively, import a portable model package in Model Registry, supply the independently recorded source checksum, validate the checkpoint with the engine, then run inference. A package alone does not transfer the dataset or Knowledge Base.

After installation, follow the [acceptance checklist](final-acceptance-checklist.md). System Status must show both services and the local database/storage. Sign in, inspect the imported model and validation versus test metrics, then run a single-image Quick Test. An offline engine is shown as unavailable, not as fabricated results.

## Update an existing installation

Stop both services. Preserve the ignored `.env`, SQLite file, and `storage/files`. Back up the existing SQLite database **before** pulling a migration update; the script makes a consistent, integrity-checked copy under ignored `storage/backups`:

```powershell
# Windows PowerShell, from the existing clone
npx.cmd tsx scripts/backup-db.ts
# Pull in GitHub Desktop, then:
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

```bash
# Pop!_OS with unchanged Python dependencies. For OCR use the guide above.
./node_modules/.bin/tsx scripts/backup-db.ts
git pull --ff-only
npm ci
npm run setup
npm run start:local
```

If Python requirement files changed, rerun the selected wheel profile, `app.txt`, editable AI package, and `pip check` before startup. Do not rerun `admin:create` on an existing account; the [administrator reset guide](windows-publication-and-transfer.md) covers credential changes. Git pulls update source, lockfiles, migrations, scripts, tests and docs. They do not overwrite ignored local secrets, databases, datasets, weights, results or uploads. Git cannot protect a file that was already tracked, so inspect the publication set before the first commit.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Engine unavailable | `AI_ENGINE_TOKEN` matches for both local services through `.env`; `AI_ENGINE_PORT` and `AI_ENGINE_URL` match; `ai/.venv` exists. |
| Address already in use | Stop the old local process or set aligned `WEB_PORT`/`BETTER_AUTH_URL` and `AI_ENGINE_PORT`/`AI_ENGINE_URL`. Trusted local auth origins cover only the configured web port. |
| CUDA unavailable | Check NVIDIA driver and CUDA wheel profile; use CPU on non-NVIDIA hardware. |
| Database migration fails | Keep the backup, inspect `npx prisma migrate status`, and resolve the specific error before restarting. Never reset an existing database to fix installation. |
| Transferred model unavailable | Check exact relative file paths and SHA-256, run `import:phase2` or validate the portable package with the running engine. |
| Older dataset ZIP cannot download | Earlier imports did not retain the original ZIP; extracted files and labels remain available. New imports retain it. |
