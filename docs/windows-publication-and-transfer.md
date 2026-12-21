# Private publication and second Windows installation

GitHub receives source and configuration templates only. The SQLite database, administrator credentials, datasets, checkpoints, uploaded images, job outputs, logs, and virtual environments stay on each computer. Review the first commit in GitHub Desktop before publishing.

## Publication set

The root `.gitignore` excludes `.env`, local SQLite files and backups, `storage` contents, `runs`, uploads, datasets, model weights and archives, `node_modules`, `.next`, Python environments, logs, and caches. It explicitly permits `.env.example` and `storage/.gitkeep`. Review GitHub Desktop's **Changes** list before the first commit: it should include `package-lock.json`, `prisma/schema.prisma`, all three `prisma/migrations/*/migration.sql` files and `migration_lock.toml`, `ai/pyproject.toml`, `ai/requirements/*.txt`, `ai/src`, `src`, `scripts`, tests, and documentation. It must not include `.env`, `storage/localvision.db`, `storage/backups`, `storage/files`, `yolo11n.pt`, `ai/.venv`, or `.next`.

The application and import scripts use paths relative to the checkout and `STORAGE_ROOT`; no source file needs the original workstation path. Historical reports retain their original machine paths as provenance; use this guide for installation commands. The transferred run metadata also contains original machine paths, but the importer reads the saved metrics and checksum and writes a model sidecar with the destination's local artifact and dataset paths. No credential value is stored in source or `.env.example`.

## Prerequisites and profiles

Install GitHub Desktop, Node.js x64 with npm, and Python 3.11 x64 with the `py` launcher on the destination. The locked Node dependency graph is `package-lock.json`; use `npm.cmd ci`. The Python profile files pin the direct package versions verified on the first workstation. Both profiles use the same application packages, including FastAPI and the worker's `psutil` dependency. Python transitive packages are resolved by pip, so preserve the profile files with the code.

| Profile | Python wheel file | Intended use |
| --- | --- | --- |
| NVIDIA CUDA training workstation | `ai/requirements/cuda.txt` | PyTorch 2.7.1 and torchvision 0.22.1 with CUDA 12.8 wheels; validate the NVIDIA driver and `torch.cuda.is_available()` before training. |
| Intel CPU inference workstation | `ai/requirements/cpu.txt` | CPU-only wheels of the same PyTorch/torchvision versions; select CPU in Inference Studio. Intel Iris Xe is not an NVIDIA CUDA device. |

The wheel channels and version pairing follow [PyTorch's official previous-version instructions](https://pytorch.org/get-started/previous-versions/). The CUDA profile was used on the RTX 3070 Laptop workstation. The separate Intel workstation has not yet been performance-tested.

## Fresh installation on either Windows computer

In GitHub Desktop, clone the private repository to any writable folder. Open PowerShell in that cloned folder. The commands below use the current directory and work even when the path contains spaces or Unicode characters.

```powershell
Copy-Item -LiteralPath '.env.example' -Destination '.env'
$authSecret = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$engineToken = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
(Get-Content -LiteralPath '.env') -replace '^BETTER_AUTH_SECRET=.*$', "BETTER_AUTH_SECRET=$authSecret" -replace '^AI_ENGINE_TOKEN=.*$', "AI_ENGINE_TOKEN=$engineToken" | Set-Content -LiteralPath '.env'
Remove-Variable authSecret,engineToken
npm.cmd ci
py -3.11 -m venv ai\.venv
```

Choose **one** Python profile on the new virtual environment. These commands do not require activating the environment or changing PowerShell execution policy:

```powershell
# NVIDIA workstation:
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\cuda.txt'

# Intel CPU workstation instead:
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\cpu.txt'

# Run after the chosen wheel command on either workstation:
& '.\ai\.venv\Scripts\python.exe' -m pip install -r 'ai\requirements\app.txt'
& '.\ai\.venv\Scripts\python.exe' -m pip install -e 'ai' --no-deps
& '.\ai\.venv\Scripts\python.exe' -m pip check
npm.cmd run setup
```

`npm.cmd run setup` generates the Prisma client, prepares a **new empty** SQLite file if necessary, applies the tracked migrations, and creates storage directories. It leaves an existing SQLite file intact. The default `DATABASE_URL=file:../storage/localvision.db` is resolved relative to `prisma/schema.prisma`. Do not copy the first computer's `.env` or database to create a fresh installation.

Create the local administrator. Use a unique email and a password of 12–128 characters. This masked prompt works in Windows PowerShell and PowerShell 7:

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

Public registration is disabled. `admin:create` refuses to add another user once an account exists. Each computer has its own administrator account and secret values.

Check the selected Python profile, then start the two local services:

```powershell
& '.\ai\.venv\Scripts\python.exe' -c 'import torch; print(torch.__version__, torch.cuda.is_available())'
npm.cmd run start:local
```

Open `http://localhost:3000/sign-in`. The engine listens on `127.0.0.1:8000`; both services share `AI_ENGINE_TOKEN` from the local `.env`. Run them separately if needed with `npm.cmd run start:engine` in one PowerShell window and `npm.cmd run dev -- --hostname 127.0.0.1 --port 3000` in another. Keep `AI_ENGINE_URL`, `AI_ENGINE_PORT`, `BETTER_AUTH_URL`, and `WEB_PORT` aligned if changing ports. Ctrl+C stops the combined launcher. A missing `.venv`, bad token, or port conflict is shown by the startup command; System Status shows when the engine is unavailable.

## Transfer the existing 50-epoch experiment without training

Transfer these existing files once by removable drive or another private file transfer. Do not put them in GitHub:

| File on the first computer | Destination relative to the clone |
| --- | --- |
| `storage/files/datasets/construction-ppe-v1-import.zip` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/run.json` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/manifest.json` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-val/evaluation.json` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-test/evaluation.json` | Same relative path |
| `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/results.png`, `confusion_matrix.png`, `BoxPR_curve.png` | Same relative paths, for Evaluation plots |

Keep the existing relative directory structure. `last.pt`, training batches, the old SQLite database, and the extracted original dataset are not needed for this registration. The ZIP already contains dataset images, labels, split manifest, README, and CC BY 4.0 license. Its expected SHA-256 is `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`; the expected `best.pt` SHA-256 is `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`. Verify both on the second computer:

```powershell
Get-FileHash 'storage\files\datasets\construction-ppe-v1-import.zip' -Algorithm SHA256
Get-FileHash 'storage\files\runs\yolo11n-20261220T010343Z-a5f66c2a\weights\best.pt' -Algorithm SHA256
npm.cmd run import:phase2
```

The importer validates and registers the 800/100/100 split dataset, original 12-class mapping, trusted 50-epoch checkpoint, actual configuration, validation/test metrics, and plots. It creates a new project and model record in the destination's local database and copies the trusted artifact into registered model storage. It does **not** retrain or create a false historical dashboard job. Rerunning it reuses the same dataset/model records. After startup, open Model Registry and Evaluation to check the imported model and independent test mAP50 `0.76689` and mAP50–95 `0.54872`.

## GitHub Desktop next steps on the first computer

1. Select **File → Add local repository** and choose this project folder. Keep the existing README and `.gitignore`. [GitHub Desktop's local repository guide](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-a-repository-from-your-local-computer-to-github-desktop?platform=windows).
2. Inspect **Changes** against the publication set above, especially `.env`, SQLite files, weights, archives, `storage`, `.venv`, and `.next`. Resolve any unexpected tracked file before committing.
3. Make the initial local commit. Then select **Publish repository**, choose the account and name, and leave **Keep this code private** selected. [GitHub's publication steps](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-an-existing-project-to-github-using-github-desktop?platform=windows).
4. On the second computer, clone that private repository with GitHub Desktop and follow the fresh installation and artifact transfer steps above.
