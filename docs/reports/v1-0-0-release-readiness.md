# LocalVision AI v1.0.0 · Local Edition release review

**29 December 2026 · Ready for owner publication to the existing private audience.** The release candidate is the working tree, including two new Git paths. The current remote commit alone omits the job-log endpoint. No changes were staged, committed, pushed, tagged or published. No retraining, weight download, upgrade of the existing Python environment or migration of owner data took place.

## Publication scope

- **Git** — `main` tracks `origin/main` at `854582c35a6a9c2d10016b27953c2592372b323f`. A read-only remote check confirmed the same default branch and commit on `AhmadAl-Habal/Yolo-Platform`. No `v1.0.0` tag was advertised. Verify repository visibility and collaborators in GitHub before publishing. V1 is the release label. Internal package and engine version strings remain unchanged.
- **Blocking omission fixed** — the old `logs/` rule hid `src/app/api/jobs/[id]/logs/route.ts` on this machine. Only the route source is now admitted under that folder. The existing handler checks management access. Include it with `.gitignore`. Runtime logs remain ignored.
- **Private paths** — replaced workstation-specific paths in the README, legacy installation draft and 12 historical reports. Page 2 of the superseded 10-page root PDF contained a local path. The original is preserved unchanged at `storage/private-docs/LocalVision_AI_User_Manual_AR.pdf` (verified SHA-256 `cc4622d72f2e6ebadf09331da3b4062af4a737f45f6cfe57c17ade789538c0ae`). Git shows removal of the **old root copy** only. The accepted manuals and assets are unchanged.
- **Required files** — 444 intended files including 21 page components, 40 API handlers, shared UI, server and engine sources, scripts, tests, `.env.example`, `package.json` and its matching lock, `ai/pyproject.toml`, all four requirements files, Prisma schema, migration lock and seven SQL migrations. Offline npm clean-install dry runs selected Windows and Linux x64 native builds, including the corresponding Next.js compiler. This did not install or compile packages. Use the complete locked install including development tools.
- **Exclusions** — the initial tree had 443 tracked files and no pending changes. Checked the final tracked and non-ignored files, ignored source directories, Git history filenames, case collisions, dependency references and build manifest. All 26 private-path probes were ignored and seven required-path probes remained visible. Added coverage for browser state, HAR captures and database copies. No matched local secret or administrator email, credential token, real environment file, runtime DB, private archive, weight, upload, raw log, environment or build cache was found in the intended set. Test credentials are fixtures. Keep loose private files under ignored storage or outside the repo.
- **Owner review** — the accepted [86-page manual](../manual/LocalVision_AI_V1_User_Manual_AR.pdf) and [74-page technical report](../technical-report/LocalVision_AI_V1_Technical_Scientific_Report_AR.pdf) have matching HTML. All 35 screenshot references resolve and the report has embedded figures. The largest intended file is the 13.09 MB manual. Review screenshot rights, sample plates, demo imagery and historical OCR examples in `docs/reports/` and test fixtures before widening access. Git history already contains earlier workstation paths and the old PDF. A new commit cannot remove those earlier copies. This review does not authorize public redistribution.

## Verification

| Evidence | Result |
| --- | --- |
| This pass, Windows | Node 26.15.0, npm 11.21.3. `npm.cmd ls --depth=0` found no missing direct dependency. Three extra local runtime packages are outside the release. `npm.cmd run typecheck`, `npm.cmd run lint` and `npm.cmd run build` passed. All 61 source routes matched the Next.js 16.5.1 manifest, including `/api/jobs/[id]/logs`. |
| Focused checks now | 32/32 Vitest tests across nine files with two workers, including local origins, optional controls, Prediction Studio, export, model UI and identifier flow. ZIP tests exercised 16 layouts through isolated multipart import and Python path resolution, including `train/images` and Roboflow `../train/images`. Five Python device tests passed. |
| SQLite now | Prisma validation passed. Seven migrations deployed on a disposable SQLite file, status current, schema diff empty and backup integrity verified. Read-only inspection of the existing local DB returned `quick_check=ok` and all seven completed migration checksums matched. No new migration. |
| Hardware and OCR now | The launcher resolved this clone’s Python 3.11.9. PyTorch 2.7.1+cu128 on the RTX 3070 Laptop GPU synchronized and returned 32768.0. RapidOCR initialized, the configured backend reported no issues and Tesseract listed English. The combined `cuda --check-only --rapidocr` command **exited 1** at `pip check` because an unrelated local EasyOCR 1.7.2 installation requests `opencv-python-headless`. Neither package is required by V1. All 15 application, CUDA and optional OCR pins matched. The pinned OpenCV import worked. No environment change was made. |
| Deployment checks now | Parsed 11 Bash and nine PowerShell blocks, both embedded Python snippets and the Node diagnostic. The fallback backup worked on a disposable DB. The diagnostic ran on Windows, reporting the verified GPU, RapidOCR and `http://localhost:3001/sign-in`. The update guard correctly rejected the pre-release remote tree. No live pull or physical Linux installation was performed. |
| Prior evidence, reused | [Owner corrections](v1-final-owner-corrections.md) recorded 248 Vitest passes in 73 files with private inputs, six core Python passes and two additional preflight checks. [Manual verification](../manual/quality-verification.md) recorded authenticated Arabic light-mode Chrome coverage, a real four-image CPU batch via API with 58 detections, reviewed Quick Test, download and export checks. The batch ZIP validated with 2/1/1 images. A single image lacked an independent validation split as expected. |
| Prior workflows and source review | [Training](advanced-training-studio-report.md), [AI reliability](qa-02-ai-prediction-reliability.md), [vehicle workflow](owner-ocr-knowledge-base-refinement-report.md) and [bilingual UI](bilingual-product-refinement-report.md) cover protected projects, model choice and trust, training and fine-tuning, evaluation, saved inspection and reviewed OCR. No fresh broad browser, training, OCR accuracy or physical Pop!_OS run. English and Arabic, RTL, themes and mobile acceptance rely on prior coverage and the spot checks below. |

The four per-browser preferences start off and only change frontend visibility. Hiding Knowledge Base Integration, Storage Diagnostics, Original Training Artifacts (saved curves) or Image Sources retains data, access rules and standalone OCR including Retry OCR. OCR candidates require visual review. A class score is not an identifier match.

## GitHub Desktop handoff

1. Confirm the intended repository visibility, authorized audience and branch **main**. Choose **Fetch origin**. If the baseline changed, review differences before combining work.
2. Review the 20 entries in **Changes** against `git status --short --untracked-files=all`. Include `.gitignore`, both READMEs, `docs/installation.md`, the [release notes](../release-notes-v1.0.0-proposed.md), the 12 path-only report edits, this report and **the new log route**. Include removal of the superseded root PDF after checking the preserved local copy. Do not add any ignored file. The two accepted documentation trees and migrations should already be tracked without edits.
3. Recommended summary — **Prepare LocalVision AI v1.0.0 Local Edition and restore the job-log route**. After review, choose **Commit to main**, then **Push origin**. Inspect the commit on GitHub, particularly `src/app/api/jobs/[id]/logs/route.ts`. Confirm the local and remote commit IDs agree.
4. If publishing a GitHub Release, choose **Releases → Draft a new release**. Create `v1.0.0` at that verified commit, use **LocalVision AI v1.0.0 · Local Edition** and paste the [release notes](../release-notes-v1.0.0-proposed.md) without the draft line. The links resolve once the tag exists. Do not attach private bundles.

## Existing Pop!_OS update

Use this **after the owner pushes the final commit**. Finish active jobs. In the terminal running `npm run start:local` press **Ctrl+C** once and wait for the prompt. If started separately, stop the web and engine terminals the same way. Confirm port 3000 (or the configured web port) and 8000 (or the configured engine port) are free. Do not kill unrelated processes.

Open Bash **inside the existing clone**, including if its name contains spaces. Check that this is the right folder. Use the normal user account and the same local `.env` as the launcher, without shell overrides or an alternate `.env.local`. Keep a separate private copy of the configured storage files, including any custom `STORAGE_ROOT`. SQLite backup alone does not include those files.

### Back up and fast-forward

The block stops on an unexpected remote, local changes, a missing backup utility, a divergent history or an absent V1 release file. It preserves ignored files and checks the remote tree before merging. Backups contain private information.

```bash
(
  set -euo pipefail
  umask 077
  root=$(git rev-parse --show-toplevel)
  cd "$root"
  pwd
  git status --short --branch --untracked-files=all
  test "$(git branch --show-current)" = main
  test "$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}')" = origin/main
  case "$(git remote get-url origin)" in
    https://github.com/AhmadAl-Habal/Yolo-Platform.git|git@github.com:AhmadAl-Habal/Yolo-Platform.git|https://github.com/AhmadAl-Habal/Yolo-Platform|git@github.com:AhmadAl-Habal/Yolo-Platform) ;;
    *) echo "Check origin locally. Expected AhmadAl-Habal/Yolo-Platform."; exit 1 ;;
  esac
  test -z "$(git status --porcelain --untracked-files=all)"
  test -f .env && test ! -f .env.local || { echo "Check local configuration"; exit 1; }
  test -x ai/.venv/bin/python
  node -v
  npm -v
  ai/.venv/bin/python -V
  test -z "$(git ls-files -- .env ai/.venv storage | grep -vx 'storage/.gitkeep' || true)"
  old=$(git rev-parse HEAD)
  echo "Before update $old"
  safe=$(mktemp -d "$HOME/localvision-backup.XXXXXXXX")
  echo "Private configuration backup $safe"
  cp -p .env "$safe/"
  printf '%s\n' "$old" > "$safe/previous-commit"
  if test -f LocalVision_AI_User_Manual_AR.pdf; then cp -p LocalVision_AI_User_Manual_AR.pdf "$safe/"; fi
  test -x ./node_modules/.bin/tsx
  test -f scripts/backup-db.ts
  ./node_modules/.bin/tsx scripts/backup-db.ts
  git fetch --no-tags origin main
  target=$(git rev-parse FETCH_HEAD)
  git merge-base --is-ancestor "$old" "$target"
  git cat-file -e "$target:src/app/api/jobs/[id]/logs/route.ts"
  git cat-file -e "$target:docs/reports/v1-0-0-release-readiness.md"
  git ls-tree -r --name-only "$target" > "$safe/incoming-files"
  if grep -E '^(\.env$|\.env\.(local|production|development)|ai/\.venv/|storage/)' "$safe/incoming-files" | grep -vx 'storage/.gitkeep'; then
    echo "Incoming tree contains private paths. Stop."
    exit 1
  fi
  git log -1 --oneline "$target"
  git merge --ff-only --no-overwrite-ignore "$target"
  if ! git diff --quiet "$old" HEAD -- package.json package-lock.json || ! test -x node_modules/.bin/prisma || ! npm ls --depth=0 >/dev/null 2>&1; then
    npm ci --include=dev
  fi
  git diff --name-only "$old" HEAD -- ai/requirements ai/pyproject.toml
  npm run setup
  ./node_modules/.bin/prisma migrate status
  echo "Update and migrations succeeded"
)
```

Record the verified backup path and previous commit. The script resolves `DATABASE_URL` relative to `prisma/`, backs up the actual file with SQLite and checks the copy. The default backup directory is `storage/backups/`. Copy that backup privately off the workstation. The pull is split into fetch and fast-forward so the incoming files can be checked first. `setup` regenerates Prisma Client, applies pending migrations and creates missing storage folders. Never recreate the administrator on an existing installation.

### Verify and start

Continue only after the success message. Run the following in the same clone. This checks the launcher's Python, performs the engine CUDA probe, checks the selected OCR dependencies and prints the configured sign-in URL without printing secrets. It does not install anything.

```bash
(
  set -euo pipefail
  root=$(git rev-parse --show-toplevel)
  cd "$root"
  node -r dotenv/config --input-type=module <<'JS'
import { engineRuntime } from "./scripts/engine-python.mjs";
import { spawnSync } from "node:child_process";
const { python, env } = engineRuntime(process.cwd());
const check = spawnSync(python, ["-B", "-c", `
import torch, torchvision, cv2, fastapi, uvicorn, ultralytics
from localvision_ai.hardware import cuda_status, ocr_status
print("PyTorch", torch.__version__, "CUDA runtime", torch.version.cuda)
print(cuda_status())
print(ocr_status())
`], { env, stdio: "inherit" });
if (check.status !== 0) process.exit(1);
console.log(new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000").origin + "/sign-in");
JS
  npm run start:local
)
```

Open [http://localhost:3000/sign-in](http://localhost:3000/sign-in) by default, or [http://localhost:3001/sign-in](http://localhost:3001/sign-in) if configured for 3001. Use the printed origin. Stop with **Ctrl+C**. Expect `2.7.1+cpu`, `CPU_ONLY` and CUDA unavailable on the current CPU installation. That is a valid CPU setup. A working driver alone does not enable PyTorch CUDA. Only a successful synchronized computation with `tensor_check` equal to `32768.0` establishes GPU execution. An empty `ocrIssues` list indicates the configured components were found. Verify a real reading separately.

### Only if a dependency is missing

- If the existing backup script or local `tsx` is absent, **stop before pulling**. Use the [offline backup fallback](../installation.md#offline-backup-fallback) for the actual SQLite file, verify the copy and follow the recovery procedure there.
- If the web dependencies need repair, use `npm ci --include=dev` after the backup, then `npm run setup` and `./node_modules/.bin/prisma migrate status`. V1 uses local tools from development dependencies.
- If a Python import fails or the listed requirements changed, compare installed versions first with `ai/.venv/bin/python -m pip check` and `ai/.venv/bin/python ai/install-profile.py cpu --check-only` (use `cuda` for an existing CUDA build). For missing CPU requirements only, run `ai/.venv/bin/python ai/install-profile.py cpu`. Never run that installer on a CUDA setup you wish to preserve. Do not copy a Windows virtual environment.
- **Optional NVIDIA switch** for the 2 GiB T500, with services stopped. Run `nvidia-smi`, then `ai/.venv/bin/python ai/install-profile.py cuda` and `ai/.venv/bin/python ai/verify-cuda.py`. This explicitly downloads GPU wheels. Check driver support and free memory if computation fails. Use CPU or YOLO11n Low Memory at 320 px, batch 1, workers 0. Memory is still limited.
- **Optional OCR** for the pickup demo. Run `ai/.venv/bin/python -m pip install -r ai/requirements/ocr-experimental.txt` only if RapidOCR is missing. Set `LOCALVISION_OCR_BACKEND=rapidocr` in the existing `.env`. For Tesseract use `sudo apt update && sudo apt install -y tesseract-ocr tesseract-ocr-eng` and `tesseract --list-langs | grep -x eng`. Use `tesseract` or, with both installed, `consensus`. Remove a Windows executable override on Linux. Follow [OCR checks](../installation.md#vehicle-ocr-on-an-existing-workstation), then restart.

### Recovery

If any block stops, do not proceed blindly. Inspect the last command, `git status -sb` and `git log -1 --oneline`. Preserve local work separately and resolve a wrong branch, missing release or divergence before retrying. If the merge succeeded but installation failed, stay at that commit, repair only the failed dependency and rerun setup and migration status. If migrations fail, stop both services and keep the original database, sidecars, storage, configuration and verified pre-update backup. Check `./node_modules/.bin/prisma migrate status`. For rollback use the recorded previous commit in a separate checkout with a private **copy** of the verified backup and matching storage. Point its own `.env` at the copies. Verify integrity and existing records before switching. Never reset SQLite, overwrite the only copy, force a pull or clean ignored files.

## Transfer and owner acceptance

Use the [private-transfer steps](../installation.md#private-transfer). For the original Construction PPE experiment the local ZIP and checkpoint SHA-256 values matched the [documented bundle](../../README.md#transfer-and-register-the-completed-50-epoch-experiment). Git updates do not copy model files or records between computers.

- [ ] Confirm the same administrator, projects, datasets, models and saved results after restart. Open a historical training log and compare validation with test in Evaluation.
- [ ] Verify CPU and the chosen OCR backend in System Status on Pop!_OS. Use CUDA only after its compute check. Check the T500 preset without training.
- [ ] Import only authorized data. Validate a trusted transferred model, run CPU Quick Test, save and reopen. Run a small Prediction Job and inspect its auto-saved results.
- [ ] Check standalone OCR and Retry with integration hidden. Enable matching for the fictional demo, confirm or correct a candidate, reopen the snapshot and hide integration again.
- [ ] Spot-check English, Arabic RTL, themes, mobile controls and optional feature visibility. Confirm the refreshed app still opens the same results.

**READY FOR PUBLICATION** to the reviewed repository once the owner includes the listed changes. The missing endpoint and current-tree path disclosures are addressed. Physical T500 acceptance and the unrelated local EasyOCR dependency conflict remain documented limitations.
