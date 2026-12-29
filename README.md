# LocalVision AI

[Windows and Pop!_OS setup, CUDA repair, OCR and ZIP troubleshooting](docs/installation.md) · [Cross-platform release checks](docs/reports/cross-platform-stabilization.md)

LocalVision AI is a local object detection platform. Next.js manages projects, datasets, models, authentication, and saved results. The FastAPI engine runs YOLO11 training, evaluation, and inference. Public registration is disabled.

## Optional features in V1

In **Settings → Optional Features**, each switch starts off and applies independently in the current browser. Existing preferences survive the update.

- **Enable Storage Diagnostics** reveals a read-only scan in System Status. Disk capacity stays visible. Open Storage usage for counts without scanning references.
- **Show Original Training Artifacts** offers expandable, downloadable saved curves where available. Interactive charts, confusion and Precision–Recall plots, and original CSV downloads remain available independently.
- **Enable Image Sources** shows source management, library upload choices, filters and source metadata. Hiding the controls preserves existing relationships.
- **Knowledge Base Integration** restores optional record matching as described below.

See the [owner review and publication checklist](docs/reports/v1-owner-review.md).

### Knowledge Base integration

**Off by default.** For the computer vision demo, leave it off. Configure OCR in Model Registry and use Prediction or Quick Test to see the crop, text, OCR engine and confidence. Retry OCR and save or reopen Results in either mode.

For record matching, turn on **Settings → Optional Features → Knowledge Base Integration** (الإعدادات ← الميزات الاختيارية ← الربط مع قاعدة المعرفة). This takes effect immediately in this browser, including other tabs on the same site. Use the same host and port after restarting. A new browser, a different site address or cleared site storage starts with integration off.

Disabling it hides record controls, project links and historical matches. It keeps records, fields, links and OCR settings intact. The switch only changes the frontend. Authenticated APIs and server processing keep their existing permissions and behavior. See the [V1 release checks and Pop!_OS update](docs/reports/v1-optional-knowledge-release.md).

## Vehicle and plate review

Open **Model Registry → License Plate Recognition (OCR)** on a compatible validated model. Save the plate and vehicle roles. For the optional record demo, enable the integration in Settings, then follow the model’s **Knowledge Base** link and verify the displayed project. In a new project, **Fields → Apply Vehicle Registry template** adds the seven owner and vehicle fields. Use the record identifier for the plate. The Windows vehicle project already has these fields and the fictional record.

In **Prediction** or **Quick Test**, select the model and image. With integration on, readable plates prefill the inspector and search the current project. Compare the plate crop, vehicle and suggested record, correct the text if needed, then choose **Confirm record link**. In Quick Test choose **Save to Results**. Saved links retain the reviewed details. A single OCR engine can suggest a record. Automatic links still require the stricter consensus and association checks.

- [Windows pickup demonstration and verified results](docs/reports/owner-ocr-knowledge-base-refinement-report.md)
- [Update an existing Pop!_OS CPU installation, enable RapidOCR and import the private demonstration](docs/reports/github-and-popos-update-readiness.md)

**License Plate Recognition (OCR)** uses a trusted vehicle and plate detector and the locally configured OCR engine. Check the suggested plate and vehicle classes against the model labels. Toggle recognition and choose **Save model settings** to persist the choice for that model. Keep each class in one role. Ambiguous mappings need review. Unrelated models have no OCR panel. Check every plate against the original image before linking it to a record. A detector score or an OCR suggestion alone cannot verify identity.

**Release status:** This iteration is still under review and has not been tagged or published. Full Arabic coverage and authenticated visual acceptance remain incomplete. See the [release readiness report](docs/reports/final-release-readiness-report.md), [installation guide](docs/installation.md), [manual acceptance checklist](docs/final-acceptance-checklist.md), and [known limitations](docs/known-limitations.md).

## Language and vehicle records

Use the language selector on sign-in or in the header to switch English and Arabic. The choice is stored in a local browser cookie, independently of the theme; Arabic uses right-to-left layout. See [bilingual coverage](docs/reports/bilingual-product-refinement-report.md) for the route checklist. Authenticated visual acceptance is pending. Project names, identifiers, uploaded filenames and stored records are not translated.

Each project has a separate Knowledge Base. The [prepared pickup example](docs/reports/owner-ocr-knowledge-base-refinement-report.md) shows automatic candidate lookup followed by a reviewed record link. This example does not establish the reliability of unattended matching. A fresh clone has no local demo records.

Windows and Pop!_OS x86-64 use the same explicit `cpu` and `cuda` profiles. Start in the repository root. Each workstation keeps its own `.env`, SQLite database, Python virtual environment and `storage/files`. Pop!_OS hardware acceptance is pending.

## Academic demonstration

The [academic demo guide](docs/academic-demo-guide.md) gives 5, 10, and 20 minute presentation sequences and an optional second-domain workflow. After importing the verified Construction PPE experiment with `npm run import:phase2`, preview the demo setup with `npm run demo:setup`. Run `npm run demo:setup -- --apply` **only when you choose to create** the separate `Construction PPE Academic Demo` project in the current local database. Repeating the command reuses its project, dataset, model, class records, Knowledge Base records, and example images. It verifies the original 50-epoch checkpoint and evaluation first, shares the already imported dataset and evaluation artifacts, and links or copies only a small checkpoint and two held-out example images. It never trains or downloads data. See the guide for Windows/Pop!_OS commands, transfer requirements, and the distinction between held-out images and new external photographs.

## Architecture and Training Studio

In **Training Jobs** select an **Architecture**. For missing official weights, **Install weights** beside the selector opens **Available Architectures** at the selected card. Use the card’s install button to start the download. Installing weights preserves the form and rechecks readiness. Only **Start training** requests a job.

The catalog lists official YOLO11n/s/m/l/x detection weights separately from project models. Published COCO validation mAP and parameter/FLOP counts describe the reference benchmark. Watch measured byte progress and retry or cancel if needed. Files are cached under the ignored `storage/files/base-models/` directory. A previously identified local `yolo11n.pt` is usable on the Windows workstation without another download. Its recorded SHA-256 identifies the local artifact, while the official release does not publish a digest. Managed weights can be removed when no training job is using them. Offline training can reuse installed weights.

Select a project, a ready dataset and a training name. New training uses YOLO11n and official pretrained weights. Verified CUDA is preferred when available. At up to 4 GiB, **Low Memory** is selected automatically (2 GiB uses 320 px and batch 1, 4 GiB uses 416 px and batch 2). Other devices retain **Balanced Training** (50 epochs). **Quick Smoke Test** runs one epoch with smaller settings on limited GPUs. **Extended Training** starts at 100 epochs. **CPU-Compatible** starts on CPU with 20 epochs. You can still select architecture, preset, device and epochs. Smaller inputs can reduce plate recall.

Choose **Start training** once. The server checks the data, weights, hardware and configuration before creating a job. **Fine-tune using this model** starts a new run from the selected trusted checkpoint. **Resume interrupted run** keeps the original dataset, architecture, device, epoch target and optimizer state when the checkpoint permits. **Duplicate settings** copies a saved configuration. The API still accepts scratch initialization and advanced settings.

In **Training History**, read completed and configured epochs on each card. **Inspect logs** opens the job’s own output inline. **More actions** groups secondary actions. **View details** opens the live monitor, where the worker log is initially collapsed. The nine-field configuration summary uses recorded values, including resolved optimizer settings where available. Full metadata remains under technical details.

### Prediction and training measurements

Use **Prediction** for automatically saved single or batch results. New images are included immediately. Choose library images only if you also want to process them. **Quick Test** uses one temporary image and offers **Save to Results**. Both show device selection and use confidence 0.25 and NMS IoU 0.45 by default. The API still accepts explicit thresholds.

Open **Evaluation → Training History** or a training job. Hover, tap or move the range control with arrow keys to see the recorded epoch and values. Losses use their original scale. Validation scores use percentages. Each best value is specific to a metric. Validation and held-out test cards report separate evaluations. Select **Download original results.csv** for the exact run artifact where available. See the [owner acceptance report](docs/reports/owner-acceptance-refinement-report.md) for metric definitions, evidence and manual checks.

The existing Windows and Pop!_OS install/update/start commands below also apply to this milestone. There is **no new migration or dependency**; pull the source update, keep the existing ignored `.env`, SQLite and `storage/files`, then start both services. Base weights are not stored in Git or included in a project model package. To use a base model offline on another computer, transfer its managed `.pt` and matching status JSON within `storage/files/base-models/`, or install it explicitly there. Verify its recorded SHA-256 before use. Trained project models and their evaluation artifacts follow the separate transfer workflows below. See the [Advanced Training Studio report](docs/reports/advanced-training-studio-report.md) for verified behavior, limitations and manual acceptance steps.

## Windows 11: install and start

Install Node.js 24 with npm, Python 3.11 with the `py` launcher, and GitHub Desktop. Clone the private repository, then open PowerShell in the clone. These commands work when the path contains spaces or Unicode characters.

```powershell
npm.cmd ci
py -3.11 -m venv ai\.venv
if (Test-Path -LiteralPath '.env') { throw 'Use the update instructions for an existing installation.' }
$authSecret = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$engineToken = node -p "require('node:crypto').randomBytes(32).toString('hex')"
if (!$authSecret -or !$engineToken) { throw 'Check Node.js before continuing.' }
(Get-Content -LiteralPath '.env.example') -replace '^BETTER_AUTH_SECRET=.*$', "BETTER_AUTH_SECRET=$authSecret" -replace '^AI_ENGINE_TOKEN=.*$', "AI_ENGINE_TOKEN=$engineToken" | Set-Content -LiteralPath '.env' -Encoding ascii
Remove-Variable authSecret,engineToken
```

Choose `cuda` for NVIDIA or `cpu` for CPU-only use. The installer checks the chosen build.

```powershell
$py = '.\ai\.venv\Scripts\python.exe'
$profileName = Read-Host 'Choose cpu or cuda'
& $py ai/install-profile.py $profileName
if ($LASTEXITCODE -ne 0) { throw 'Resolve the Python setup error before continuing.' }
npm.cmd run setup
```

The [installation guide](docs/installation.md) includes independent PyTorch verification, Linux GPU repair and OCR installation for both platforms.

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
sudo apt install -y git curl ca-certificates openssl libgl1 libgomp1 libglib2.0-0
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
curl -LsSf https://astral.sh/uv/install.sh | sh
git clone 'https://github.com/AhmadAl-Habal/Yolo-Platform.git' localvision-ai
cd localvision-ai
node --version
npm --version
"$HOME/.local/bin/uv" python install 3.11
"$HOME/.local/bin/uv" venv --seed --python 3.11 ai/.venv
npm ci
```

Create local secrets only for a fresh installation. Enter `cpu` for Intel or `cuda` to explicitly install NVIDIA dependencies. On an existing machine, use the [profile update instructions](docs/installation.md#switch-or-verify-pytorch-on-an-existing-machine).

```bash
test ! -e .env || { echo "Use the existing installation update instructions"; exit 1; }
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
"$py" ai/install-profile.py "$profile" && npm run setup
```

The Linux launcher selects `ai/.venv/bin/python`. `cpu` uses CPU execution. `cuda` must pass a real device calculation. After a successful fresh setup, create the first administrator with the masked prompt.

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

If Python dependencies change, run `ai/install-profile.py` with the same profile and the clone’s Python before restarting. Keep existing secrets, database, models and storage private. Use the [update and backup steps](docs/installation.md#update-an-existing-installation).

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

With **Knowledge Base Integration** enabled, the authenticated **Knowledge Base** page lets each project configure structured fields, create and manage records, associate one general record with each class, and preview/import/export UTF-8 CSV. Supported fields include short/long text, integer, decimal, boolean, date, HTTP(S) URL, email, select and identifier. Records can be edited, duplicated, archived and restored. Permanent deletion is blocked when a class or saved detection refers to the record. CSV import validates the entire file and commits all rows together; it never overwrites an existing record. A template and filtered export are available from the page.

Quick Test and saved Results show configured information in the selected detection inspector. A class association describes the **category** detected by YOLO. Plate OCR can prefill an identifier and suggest a specific record in that project. You can correct the reading, repeat the lookup or explicitly link a record. YOLO does not read text, recognize a unique physical asset, or assign a database match confidence. The result keeps the original model predictions and stores a separate Knowledge Base snapshot when saved. Editing or archiving a record does not rewrite that snapshot. Older saved results without snapshots show a current lookup until an explicit **Refresh class link** action saves one.

Before pulling this update on a computer with an existing local database, stop the services and create a consistent backup. The backup script verifies SQLite integrity and saves the copy under ignored `storage/backups`. The V1 visibility switch needs no migration. The following commands apply any previously pending migrations and regenerate Prisma Client.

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
