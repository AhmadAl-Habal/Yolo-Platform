# LocalVision AI

LocalVision AI is a local object detection platform. Next.js manages projects, datasets, models, authentication, and saved results. The FastAPI engine runs YOLO11 training, evaluation, and inference. Public registration is disabled.

## Vehicle and plate review

Open **Model Registry → License Plate Recognition (OCR)** on a compatible validated model. Save the plate and vehicle roles. Follow its **Knowledge Base** link and verify the displayed project. In a new project, **Fields → Apply Vehicle Registry template** adds the seven owner and vehicle fields. Use the record identifier for the plate. The Windows vehicle project already has these fields and the fictional record.

In **Prediction** or **Quick Test**, select the model and image. Readable plates prefill the inspector and search the current project. Compare the plate crop, vehicle and suggested record, correct the text if needed, then choose **Confirm record link**. In Quick Test choose **Save to Results**. Saved links retain the reviewed details. A single OCR engine can suggest a record. Automatic links still require the stricter consensus and association checks.

- [Windows pickup demonstration and verified results](docs/reports/owner-ocr-knowledge-base-refinement-report.md)
- [Update an existing Pop!_OS CPU installation, enable RapidOCR and import the private demonstration](docs/reports/github-and-popos-update-readiness.md)

**License Plate Recognition (OCR)** uses a trusted vehicle and plate detector and the locally configured OCR engine. Check the suggested plate and vehicle classes against the model labels. Toggle recognition and choose **Save model settings** to persist the choice for that model. Keep each class in one role. Ambiguous mappings need review. Unrelated models have no OCR panel. Check every plate against the original image before linking it to a record. A detector score or an OCR suggestion alone cannot verify identity.

**Release status:** This iteration is still under review and has not been tagged or published. Full Arabic coverage and authenticated visual acceptance remain incomplete. See the [release readiness report](docs/reports/final-release-readiness-report.md), [installation guide](docs/installation.md), [manual acceptance checklist](docs/final-acceptance-checklist.md), and [known limitations](docs/known-limitations.md).

## Language and vehicle records

Use the language selector on sign-in or in the header to switch English and Arabic. The choice is stored in a local browser cookie, independently of the theme; Arabic uses right-to-left layout. See [bilingual coverage](docs/reports/bilingual-product-refinement-report.md) for the route checklist. Authenticated visual acceptance is pending. Project names, identifiers, uploaded filenames and stored records are not translated.

Each project has a separate Knowledge Base. The [prepared pickup example](docs/reports/owner-ocr-knowledge-base-refinement-report.md) shows automatic candidate lookup followed by a reviewed record link. This example does not establish the reliability of unattended matching. A fresh clone has no local demo records.

The installation profiles are **Windows 11 with NVIDIA CUDA** for training and inference, and **Pop!_OS on Intel hardware with CPU-only PyTorch** for inference. The Pop!_OS profile still needs acceptance testing on that workstation. Run commands from the repository root. Each computer keeps its own `.env`, SQLite database, virtual environment, and `storage/files` directory.

## Academic demonstration

The [academic demo guide](docs/academic-demo-guide.md) gives 5, 10, and 20 minute presentation sequences and an optional second-domain workflow. After importing the verified Construction PPE experiment with `npm run import:phase2`, preview the demo setup with `npm run demo:setup`. Run `npm run demo:setup -- --apply` **only when you choose to create** the separate `Construction PPE Academic Demo` project in the current local database. Repeating the command reuses its project, dataset, model, class records, Knowledge Base records, and example images. It verifies the original 50-epoch checkpoint and evaluation first, shares the already imported dataset and evaluation artifacts, and links or copies only a small checkpoint and two held-out example images. It never trains or downloads data. See the guide for Windows/Pop!_OS commands, transfer requirements, and the distinction between held-out images and new external photographs.

## Base Models and Training Studio

Open **Training Jobs** after starting both services. The Base Models section lists official YOLO11n/s/m/l/x detection weights separately from project models. Published COCO validation mAP and parameter/FLOP counts are reference results, not evaluations of your dataset. Installation is explicit: choose **Install weights** for a model, watch measured byte progress, and retry or cancel if needed. Files are cached under the ignored `storage/files/base-models/` directory. A previously identified local `yolo11n.pt` is usable on the Windows workstation without another download; its recorded SHA-256 identifies the local artifact, while the official release does not publish a digest. Managed weights can be removed when no training job is using them. Offline training can reuse installed weights.

Select an active project, a ready dataset version and a training name. New experiments default to YOLO11n, official pretrained weights and **Balanced Training** (50 epochs). The device defaults to available CUDA, otherwise CPU. You can change epochs, architecture and device. Changing the preset resets epochs, device and its internal settings. It preserves the architecture. **Quick Smoke Test** checks the workflow in one epoch. **Extended Training** allows 100 epochs. **Low Memory** uses smaller inputs and batches. **CPU-Compatible** starts on CPU with 20 epochs.

Choose **Start training** once. The server checks data, weights, hardware and configuration, then rechecks before creating a job. Resolve any blocking error and retry. Install missing official weights explicitly in the base-model section. Inspect effective settings, warnings and logs on the job detail page. **Fine-tune this model** uses a trusted source model. **Resume interrupted run** keeps the original dataset, architecture, device, epoch target and optimizer state when the checkpoint permits. **Duplicate settings** starts from a saved job configuration. The API still accepts scratch initialization and explicit advanced settings. Custom preset editing is hidden.

### Prediction and training measurements

Use **Prediction** for automatically saved single or batch results. New images are included immediately. Choose library images only if you also want to process them. **Quick Test** uses one temporary image and offers **Save to Results**. Both show device selection and use confidence 0.25 and NMS IoU 0.45 by default. The API still accepts explicit thresholds.

Open **Evaluation → Training History** or a training job. Hover, tap or move the range control with arrow keys to see the recorded epoch and values. Losses use their original scale. Validation scores use percentages. Each best value is specific to a metric. Validation and held-out test cards report separate evaluations. Select **Download original results.csv** for the exact run artifact where available. See the [owner acceptance report](docs/reports/owner-acceptance-refinement-report.md) for metric definitions, evidence and manual checks.

The existing Windows and Pop!_OS install/update/start commands below also apply to this milestone. There is **no new migration or dependency**; pull the source update, keep the existing ignored `.env`, SQLite and `storage/files`, then start both services. Base weights are not stored in Git or included in a project model package. To use a base model offline on another computer, transfer its managed `.pt` and matching status JSON within `storage/files/base-models/`, or install it explicitly there. Verify its recorded SHA-256 before use. Trained project models and their evaluation artifacts follow the separate transfer workflows below. See the [Advanced Training Studio report](docs/reports/advanced-training-studio-report.md) for verified behavior, limitations and manual acceptance steps.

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

For **Windows CPU inference**, use the same Windows commands with `ai\requirements\cpu.txt` in place of `ai\requirements\cuda.txt`. Keep the `app.txt`, editable AI package, `pip check`, `setup`, administrator and startup steps. Confirm `torch.cuda.is_available()` prints `False` and select CPU for analysis. The [installation guide](docs/installation.md) shows all three supported profiles together.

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

For updates, stop the services, pull in GitHub Desktop on Windows or run `git pull --ff-only` on Pop!_OS, then apply dependencies and migrations. `setup` applies pending migrations while retaining an existing database. Reinstall the selected Python profile only when its requirements change. Keep the transferred bundle under `storage/files`. **Before applying the platform-management migration to an existing database**, create a consistent SQLite backup with the tracked script. It verifies the copy with SQLite `quick_check` and prints its ignored location under `storage/backups`. Skip this backup command only on a fresh install with no database yet.

```powershell
# Windows, after Pull in GitHub Desktop:
npm.cmd ci
npx.cmd tsx scripts/backup-db.ts
npm.cmd run setup
npm.cmd run start:local
```

```bash
# Pop!_OS:
git pull --ff-only
npm ci
./node_modules/.bin/tsx scripts/backup-db.ts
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

The **Quick Test Model** action in Model Registry uses a trusted validated checkpoint and one image without creating a batch manually. Its result remains temporary until you select **Save to Results**. Dataset Explorer browses read-only Ground Truth labels; Results browses saved model predictions. See the [Interactive Vision Studio completion report](docs/reports/interactive-vision-studio-report.md) for verified API behavior, remaining visual checks, and the Windows/Pop!_OS acceptance steps.

## Platform management and portable model packages

The Projects, Datasets, Classes, Model Registry, Image Library, Training/Prediction Jobs, Results, and System Status pages now include management actions. Archive preserves records and files. Permanent deletion is explicitly confirmed and blocked when historical dependencies exist. System Status shows a **dry-run** missing-artifact and potential-orphan preview; it never deletes files. New dataset uploads retain their exact original ZIP for authorized download. Earlier imports did not save the original ZIP, so their download link reports that it is unavailable; extracted data remains intact.

To move one trusted trained model without its entire dataset, use **Portable package** in Model Registry on the source computer. The ZIP contains weights, ordered class mapping, selected training configuration, provenance, available evaluation JSON/plots, and SHA-256 checksums. Record an independent SHA-256 of the source weights before transfer. Copy the ZIP privately to the destination, select an active project, and **Import package** in Model Registry. The package is registered as **unverified** even when its internal checksums pass. With the AI engine running, an administrator compares the source checksum, enters it in **Trusted SHA-256 checksum**, and chooses **Validate checkpoint**. The engine then checks the real detection task and ordered checkpoint class names. Only a validated model appears in Quick Test or Prediction Jobs. The dataset is optional for this inference path; it is needed only to reproduce training.

The portable package does not contain administrator accounts, secrets, raw training images, or full training runs. If the original dataset and complete experiment are needed on another computer, use the full transfer and `import:phase2` workflow above instead. Existing project-local records, database IDs and artifact keys are never copied through a model package.

See the [Phase 3 integration report](docs/reports/phase-3-ai-integration-report.md), [AI engine contract](docs/ai-engine-contract.md), and [database schema](docs/database-schema.md).

## Knowledge Base and detection links

The authenticated **Knowledge Base** page lets each project configure structured fields, create and manage records, associate one general record with each class, and preview/import/export UTF-8 CSV. Supported fields include short/long text, integer, decimal, boolean, date, HTTP(S) URL, email, select and identifier. Records can be edited, duplicated, archived and restored. Permanent deletion is blocked when a class or saved detection refers to the record. CSV import validates the entire file and commits all rows together; it never overwrites an existing record. A template and filtered export are available from the page.

Quick Test and saved Results show configured information in the selected detection inspector. A class association describes the **category** detected by YOLO. Plate OCR can prefill an identifier and suggest a specific record in that project. You can correct the reading, repeat the lookup or explicitly link a record. YOLO does not read text, recognize a unique physical asset, or assign a database match confidence. The result keeps the original model predictions and stores a separate Knowledge Base snapshot when saved. Editing or archiving a record does not rewrite that snapshot. Older saved results without snapshots show a current lookup until an explicit **Refresh class link** action saves one.

Before pulling this update on a computer with an existing local database, stop the services and create a consistent backup. The backup script verifies SQLite integrity and saves the copy under ignored `storage/backups`. Then apply the additive migrations and regenerate Prisma Client:

```powershell
# Windows PowerShell, from D:\Work\Projects\شبكات عصبونية
npx.cmd tsx scripts/backup-db.ts
git pull --ff-only
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

```bash
# Pop!_OS, source-only update with unchanged Python dependencies.
# For the vehicle demo use docs/reports/github-and-popos-update-readiness.md.
npx tsx scripts/backup-db.ts
git pull --ff-only
npm ci
npm run setup
npm run start:local
```

For a **fresh installation**, run `npm run setup` without the backup step, then follow the administrator creation and Python profile steps above before `npm run start:local`. Existing ignored `.env`, SQLite data, model weights, datasets and results remain local through Git pulls. The Knowledge Base adds no Python or Node dependency and does not require retraining. An isolated verification command for Windows is `npx.cmd tsx scripts/verify-knowledge.ts`; on Pop!_OS use `npx tsx scripts/verify-knowledge.ts` after placing the trained model and held-out test images at the documented artifact paths. It creates a separate ignored database and storage root and requires the AI engine's existing Python environment. It leaves the isolated artifacts for review.

See the [Knowledge Base completion report](docs/reports/knowledge-base-and-detection-linking-report.md) for the schema, verification evidence, limitations and manual checklist.
