# GitHub review and Pop!_OS update

Use the [current owner review and publication list](v1-owner-review.md), [Pop!_OS commands](v1-optional-knowledge-release.md#existing-pop_os-installation) and [cross-platform checks](cross-platform-stabilization.md). The publication counts and six files below describe the earlier handoff. The private transfer instructions and checksums still apply.

27 December 2026 · Windows verification · Existing private repository, branch `main`

**Ready for owner code review.** No new migration or Node package is required. The optional CPU OCR profile now pins the locally working ONNX Runtime alongside RapidOCR. The real Windows pickup test, isolated transfer checks and production build passed. Linux installation, protected browser layout and sign-in on the second machine remain owner acceptance items. No packages were installed, no model was trained and no Git publication action was taken.

## Publication evidence from the earlier handoff

- The final scan covered 355 tracked files and six untracked publication candidates. There were 31 modified files, zero staged changes and no whitespace errors. The existing baseline already tracks the Next.js and Python sources, `ai/src/localvision_ai/identifier.py`, `ai/pyproject.toml`, `ai/requirements/{app,cpu,cuda,ocr-experimental}.txt`, `package.json`, `package-lock.json`, `.env.example`, `scripts/start-local.mjs`, `scripts/start-engine.mjs`, database scripts and tests. Include their updates. The npm root dependencies and devDependencies match the lockfile.
- Keep `prisma/schema.prisma`, `prisma/migrations/migration_lock.toml` and all seven tracked migration directories. These are `20261214205631_phase2_platform_core`, `20261214215942_phase3_job_foundation`, `20261214230000_init`, `20261221060000_training_job_name`, `20261221180000_platform_management`, `20261222145557_knowledge_base_linking` and `20261222150000_knowledge_model_class_map`. The last three are already tracked. Local Prisma status is up to date.
- The earlier handoff added six files, now tracked. They include the project context component, knowledge review and vehicle template services, vehicle review tests, this guide and the [vehicle handoff](owner-ocr-knowledge-base-refinement-report.md).
- No ignored files were tracked. Probes confirmed exclusions for local environment files, databases, backups, datasets, uploads, weights, runs, OCR caches, virtual environments, build output, QA artifacts and logs. The only tracked binary assets were the favicon and the existing Arabic manual PDF (about 1.12 MiB). No detected local secret values or publication credentials. Credential-pattern hits were synthetic authentication and error-redaction tests. The scanner cannot certify the contents of every historical commit or embedded PDF image.
- Runtime imports and paths were reviewed for case and separators. No case collisions or unresolved case-sensitive `@/` source imports were found. The optional PowerShell comparison queue uses Windows Python. The main launcher uses `ai/.venv/bin/python` on Linux, sets `PYTHONPATH`, binds loopback and passes the local environment to both services. SQLite paths resolve from `prisma/`. Both services resolve relative `STORAGE_ROOT` from the repository. Run as the local owner with writable storage and database directories.
- Checks passed on Windows with Node 26.15.0 and Python 3.11.9. TypeScript and ESLint were clean, Next.js 16.5.1 built successfully, Vitest passed 195/195 in 65 files with two workers and local evidence enabled, and pytest passed 38/38 with one Starlette test-client deprecation warning. Private artifact cases skip without their inputs. All six Bash blocks passed a Git Bash syntax check. Both launchers passed Node syntax checks. The four private transfer and checkpoint hashes were verified against this guide. The Windows OCR check initialized three bundled models and found Tesseract English data. No Linux wheel or clean-install test was performed here.
- Windows `pip check` reports experimental EasyOCR 1.7.2 lacks `opencv-python-headless`. EasyOCR is outside the supported profiles. Do not reproduce that experiment or install a second OpenCV distribution for this demo. Local `npm ls --depth=0` also listed extraneous `@emnapi/runtime`, `@img/sharp-wasm32` and `tslib`. Use the lockfile on Linux. The existing Windows environment was left intact.

## GitHub Desktop

1. Select the existing repository and `main`. Fetch origin and check for unexpected incoming changes before committing. Review the complete Changes list, including the [current additions](v1-owner-review.md#publication). Do not publish a new repository.
2. Check that no `.env` other than `.env.example`, ZIP, CSV data, database, private image, model or QA log is selected. Keep the repository private. The handoff contains local demonstration paths, fictional record values and the example plate. Review those details before any wider sharing.
3. Suggested summary **Make Knowledge Base integration optional and stabilize Windows and Linux setup**. The owner can choose **Commit to main**, review History, then **Push origin**. Verify the remote includes all current additions, dependency definitions and seven migrations before updating Pop!_OS.

## Existing Pop!_OS installation

Use Bash in the current clone after the owner pushes. Keep the existing account, secrets and local data. Stop the launcher with Ctrl+C after jobs finish. Use the actual clone directory if it differs. Run the blocks in order in the same terminal. Stop on errors. Do not switch a dirty or divergent branch automatically.

### 1. Preflight and backup · required

```bash
cd "$HOME/Projects/Yolo-Platform"
set -euo pipefail
git status -sb
test "$(git branch --show-current)" = main
test -z "$(git status --porcelain)"
test -f .env
node --version
npm --version
py=ai/.venv/bin/python
"$py" -c 'import sys; assert sys.version_info[:2] == (3,11)'
test -x ./node_modules/.bin/tsx
umask 077
backup="$HOME/localvision-backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup"
cp -p .env "$backup/env.private"
chmod 600 "$backup/env.private"
db=$(node -r dotenv/config -e 'const u=process.env.DATABASE_URL; if (!u?.startsWith("file:")) process.exit(1); console.log(require("path").resolve("prisma",decodeURIComponent(u.slice(5))))')
files=$(node -r dotenv/config -e 'console.log(require("path").resolve(process.env.STORAGE_ROOT || "storage/files"))')
test -s "$db"
test -w "$(dirname "$db")"
test -d "$files" && test -w "$files"
du -sh "$files"
df -h "$backup"
./node_modules/.bin/tsx scripts/backup-db.ts
```

Confirm **Verified SQLite backup** and enough space for the artifacts. If the old clone lacks the backup script, use the Python backup below with services stopped and the resolved paths above. The Python backup also gives an independent checked copy outside the clone. If the old Node tools are missing, use the actual existing database and artifact paths from the local configuration and set `db` and `files` manually before proceeding. Never create a blank database to get past a missing path.

```bash
"$py" - "$db" "$backup/localvision.db" <<'PY'
import pathlib, sqlite3, sys
src, dst = map(pathlib.Path, sys.argv[1:])
assert src.is_file() and not dst.exists()
with sqlite3.connect(src.resolve().as_uri() + "?mode=ro", uri=True) as source, sqlite3.connect(dst) as out:
    source.backup(out)
    assert out.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert not out.execute("PRAGMA foreign_key_check").fetchall()
print("Verified", dst)
PY
cp -a -- "$files" "$backup/files"
diff -qr -- "$files" "$backup/files"
git fetch origin
git status -sb
git diff --stat HEAD..origin/main
```

Keep the backup private and outside Git. If any storage paths are symbolic links to other volumes, back up their actual targets separately. Review incoming paths for local data conflicts. Resolve local changes or divergence before pulling.

### 2. Update code and check the Python profile

Use the project's Node 24 profile or the working supported local Node installation. Use the existing Python 3.11 environment. Keep an existing working Python profile. Use the installer only to set up or deliberately change the profile.

```bash
git pull --ff-only origin main
npm ci
py=ai/.venv/bin/python
"$py" -c 'import torch, torchvision, ultralytics, fastapi, uvicorn; print(torch.__version__)'
npm run db:generate
npm run db:deploy
npm run storage:init
./node_modules/.bin/prisma migrate status
```

If needed, explicitly choose either `"$py" ai/install-profile.py cpu` or `"$py" ai/install-profile.py cuda` for a compatible NVIDIA workstation. The CUDA installer verifies a real PyTorch calculation on the selected GPU. For problems, follow [the profile verification guide](../installation.md#switch-or-verify-pytorch-on-an-existing-machine). If migrations fail, retain the backup and diagnose the failure without resetting the database.

### 3. OCR profiles and configuration

**For the demonstrated RapidOCR workflow**, use the following commands. The profile installs `rapidocr_onnxruntime==1.4.4` and CPU `onnxruntime==1.32.0`. Its Python dependencies include NumPy, OpenCV, Pillow, PyYAML, pyclipper, Shapely, six and tqdm. Shared dependencies come from `app.txt` and pip resolves the remaining dependencies. The installed 1.4.4 distribution contains three ONNX files for detection, angle classification and recognition. These default models arrive with the wheel. No separate first-run download is expected. Verify them on the target before an offline presentation.

```bash
sudo apt update
sudo apt install -y libgl1 libglib2.0-0 libgomp1
"$py" -m pip install -r ai/requirements/ocr-experimental.txt
"$py" - <<'PY'
from pathlib import Path
import rapidocr_onnxruntime as rapid
import onnxruntime as ort
from importlib.metadata import version
models = list((Path(rapid.__file__).parent / "models").glob("*.onnx"))
assert len(models) >= 3 and all(f.stat().st_size for f in models)
assert "CPUExecutionProvider" in ort.get_available_providers()
rapid.RapidOCR()
print(version("rapidocr_onnxruntime"), ort.__version__, [f.name for f in models])
PY
```

**Only for Tesseract alone or consensus**, install the system executable and English language data. Tesseract alone is the template default and needs no RapidOCR package. Consensus needs both profiles. It keeps both readings and uses stricter checks before automatic linking.

```bash
sudo apt update
sudo apt install -y tesseract-ocr tesseract-ocr-eng
command -v tesseract
tesseract --version
tesseract --list-langs | grep -x eng
```

Edit the existing local file with `nano .env` only if configuration changes are needed. Set one `LOCALVISION_OCR_BACKEND=rapidocr` to reproduce Windows. Other values are `tesseract` and `consensus`. The engine uses PATH discovery for Tesseract. Remove a stale Windows override or set `LOCALVISION_TESSERACT=/usr/bin/tesseract` only if that is the path reported above. Leave database, storage, secrets and matching local ports unchanged.

```bash
"$py" -m pip check
node -r dotenv/config -e 'console.log("OCR",process.env.LOCALVISION_OCR_BACKEND || "tesseract","Web",process.env.WEB_PORT || "3000","Engine",process.env.AI_ENGINE_PORT || "8000")'
npm run start:local
```

Sign in with the existing administrator at the configured localhost port. In System Status check the engine, storage, database and selected device. Engine health alone cannot establish OCR readiness. Perform the image check below and inspect the actual OCR reading and backend under Technical details.

## Transfer the demonstration privately

Git carries no working database, trained weights, model settings, dataset or saved result. Transfer the following three local files using private media. Paths are relative to the Windows repository root. Keep the original image filename on the destination if convenient.

| Required file | SHA-256 |
| --- | --- |
| `storage/qa-02/Santu.localvision.zip` | `0607a53028bd6e3e00730d0baa12b4dd35823123c717498c431146299522c000` |
| `storage/qa-02/vehicle-demo.csv` | `7794acb4c502d17010391f4e2c94fd9097371ffcd3328bd1901148d41e44a452` |
| `storage/files/images/cmy1gy3iy0000w1zwgh4zcmrf/b9b413f7-56da-4c43-8bdc-cf14ee4af724.jpg` | `6752b183eba2b2cc853b903f25598f11609464a55c44d605f2c9dc1d812af9c9` |

The package was created using the trusted Model Registry exporter and inspected again. The older `QA-Santu.zip` is unsuitable for the model importer. A fresh export via **Portable package** may have a different ZIP hash. Verify a new export against its own source hash. The checkpoint hash below is independent of ZIP metadata.

1. On Linux run `sha256sum Santu.localvision.zip vehicle-demo.csv b9b413f7-56da-4c43-8bdc-cf14ee4af724.jpg` in the transfer directory before renaming anything. Stop on a mismatch.
2. Use or create **Vehicle & Plate Comparison**. If the exact trusted model already exists, reuse it. Otherwise go to **Model Registry → Import a portable LocalVision model package**, select the vehicle project and the prepared ZIP. The model starts as **Registered**. Confirm the trusted source, enter the **checkpoint** SHA-256 `5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e` and choose **Validate checkpoint** as administrator. Wait for readiness. The package includes both evaluation JSON splits, training plots, confusion matrices and PR curves. No dataset or training run is required for inference.
3. In the Santu card enable **License Plate Recognition (OCR)**, choose plate `license-plate` and vehicle `vehicle`, then **Save model settings**. For matching, enable **Settings → Optional Features → Knowledge Base Integration** in this browser. Return to the Santu card, follow its Knowledge Base link and verify the project. For OCR alone, leave integration off and skip the record steps. Apply **Fields → Apply Vehicle Registry template** if needed. This recreates the seven typed keys. The template preserves compatible fields and makes additions optional for existing populated projects.
4. Search Records for the plate. If absent, use **Import / Export** to preview the CSV. Check the identifier and all seven fields. Import only when one row is valid and zero invalid. A test against a separate migrated SQLite database successfully imported this package and record, rejected the duplicate row and found the real OCR candidate. The test did not mark the imported checkpoint trusted.
5. In **Prediction**, choose this project, Santu and **CPU**. Upload the JPEG once, inspect the recognized text and compare it with the visible plate. Correct if necessary, confirm the fictional record and reopen from Results after refreshing. Check **Evaluation** for separate validation and test splits. No unattended matching guarantee is implied. For later dataset work, transfer the authorized original YOLO ZIP separately through Datasets. Saved Windows results stay on Windows. Export JSON, CSV and annotations for reference or run the image locally for a new Linux result.
