# LocalVision AI — Phase 1 recovery report

Date: 19 December 2026. Project: `D:\Work\Projects\شبكات عصبونية`. This report records only observed results. No model weights, dataset, training, inference, driver, security policy, application data, or Git remote were changed.

## Initial findings and preservation

The existing `storage/localvision.db` passed SQLite `quick_check` and contained three applied migrations but zero users, credential accounts, and other application records. Before changing code, a consistent SQLite backup was created with `better-sqlite3`'s backup API at `storage/backups/localvision-pre-phase1-20261219.db` (274,432 bytes, `quick_check=ok`). The original database remains in place, with zero users after recovery testing. Initial file counts in each of `storage/files/{analysis,datasets,images,models,reports,tmp,training}` were zero. Temporary reports and browser screenshots were added later. No absolute old-path reference was found in application source; the old `D:\شبكات عصبونية` directory was not found. This directory still has no `.git` metadata; a limited scan of `D:\Work\Projects` and Codex worktrees found no LocalVision Git checkout. Git recovery was nonblocking as authorized.

## Styling root cause and changes

Tailwind CSS 4.3.3 and `@tailwindcss/turbopack` 4.3.3 were installed. `src/app/globals.css` imported Tailwind and the root layout imported that CSS, but `next.config.ts` omitted the Turbopack CSS loader. The previous production command explicitly selected webpack despite having no `@tailwindcss/postcss` configuration. The development CSS returned HTTP 200 but had no utility classes; the old webpack output retained a literal `@tailwind utilities` token. The project uses custom CSS variables and simple local UI components, not a shadcn generator/config file. No explicit source directive was needed: Tailwind found component classes after the loader was enabled, even under the Arabic and spaced project path.

Added the loader in `next.config.ts` and changed the build script in `package.json` to Next 16's default Turbopack. This uses installed packages and matches the installed guide at `node_modules/next/dist/docs/app/getting-started/css.md`. Added a Tailwind 4 `@custom-variant dark` selector in `src/app/globals.css` because the existing theme toggle sets `data-theme="dark"`; without it, `dark:` utilities followed the OS media query and the selected sidebar item had unreadable contrast. This selector matches [Tailwind's dark-mode guidance](https://tailwindcss.com/docs/dark-mode).

Generated development CSS now contains `.grid`, `.rounded-xl`, and `.bg-card` and loads with HTTP 200. The final Turbopack production CSS contains `.grid` and `.bg-card` and no literal `@tailwind utilities`. Edge/Playwright loaded the login page with its centered card and fields; light card background was `rgb(255,255,255)`, dark card background `rgb(23,32,51)`. An isolated production-server browser test signed in and displayed the styled dashboard; the body switched from `rgb(248,250,252)` to `rgb(15,23,42)` when the theme button was pressed. Screenshots are under `storage/tmp/recovery-login-{light,dark}.png` and `recovery-dashboard-{light,dark}.png`. The first dark dashboard screenshot revealed the variant issue; after the fix, an Edge check of `bg-slate-100 dark:bg-slate-800` changed from a light to a dark computed color when `data-theme` changed. A second authenticated dashboard screenshot after the fix was not made.

Turbopack build exits 0 but issues four warnings about dynamic filesystem access in `src/server/storage/service.ts` tracing the project into server output. They are pre-existing storage-code behavior surfaced by the bundler change; no storage service rewrite was made in this focused phase.

Files modified: `next.config.ts`, `package.json`, and `src/app/globals.css`. Files created: `ai/install-cuda.ps1`, `ai/verify-cuda.py`, this report, the consistent SQLite backup, four browser screenshots, and an installation-attempt log. Generated `.next`, Python venv/bytecode, and rebuilt esbuild files also changed. The temporary browser database and its runner were removed after the smoke test. No migration, `.env`, or application SQLite row was changed.

## Authentication verification and owner initialization

`scripts/create-admin.ts` loads `.env` with `dotenv/config`; Next loads the same `.env`, so both resolve `DATABASE_URL=file:../storage/localvision.db` relative to `prisma/schema.prisma`. Better Auth uses credential hashing and Prisma/SQLite, public sign-up is disabled except during the one-time bootstrap process, and protected layouts/API handlers require a session. The existing Vitest authentication test used a random temporary SQLite database and verified successful login, rejected wrong password, cookie-backed session, sign-out, and disabled sign-up. A separate isolated browser database was initialized from the three migrations; the actual administrator script exited 0 against it, anonymous `/dashboard` redirected to sign-in, anonymous `/api/projects` returned 401, and browser sign-in reached the dashboard. That temporary database and test script were removed after verification. The application database was not given an administrator.

Owner command, after deciding the current empty database is intended (enter values privately in their own terminal; never add them to source or a report):

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$env:ADMIN_PASSWORD = Read-Host 'Administrator password' -MaskInput
npm.cmd run admin:create
Remove-Item Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD
```

The script refuses to create a user if one already exists. No real administrator was created during recovery.

## Python and CUDA recovery

Before installation, `python` was only the Microsoft Store alias; `py`, pip, and `ai/.venv` were absent. The installed NVIDIA GPU is RTX 3070 Laptop GPU with 8,192 MiB VRAM and driver 621.47. [PyTorch's official previous-version page](https://pytorch.org/get-started/previous-versions/) documents CUDA 12.8 wheels for torch 2.7.1 and torchvision 0.22.1; [Ultralytics quickstart](https://docs.ultralytics.com/quickstart) supports Python 3.11 with compatible PyTorch. Driver 621.47 is newer than the CUDA 12.8 [Windows driver requirement](https://docs.nvidia.com/cuda/archive/12.8.0/cuda-toolkit-release-notes/index.html). No system CUDA Toolkit is needed for these wheels.

`winget install --id Python.Python.3.11 --exact --scope user --silent --accept-package-agreements --accept-source-agreements --disable-interactivity` exited 0 and installed official Python 3.11.9. Python.org says 3.11.9 was the [last Windows installer](https://www.python.org/downloads/release/python-3119/) in that series; later 3.11 security releases are source-only. `python -m venv ai/.venv` succeeded. The initial `pip --version` inside the venv failed with `UnicodeEncodeError` under the console's default cp1252 encoding when printing the Arabic path. With `PYTHONUTF8=1`, pip 24.0 worked and reported the correct venv path. The installer script always sets `PYTHONUTF8=1`.

`ai/install-cuda.ps1` is a direct terminal command for the large wheel installation. It preserves pip's persistent cache, sets a 120-second network timeout and 10 retries, logs pip output to `storage/files/reports`, installs the official pinned CUDA torch/vision pair and a compatible Ultralytics 8.3 release with the project dependencies, then runs `pip check`, the existing hardware CLI, and `ai/verify-cuda.py`. The latter prints exact installed versions and performs explicit CUDA allocation, matrix multiplication, and synchronization. One execution started at 19:45 local time; it upgraded pip to 26.3.1 and reached the 3,273.1 MB `torch-2.7.1+cu128` wheel download. After several minutes, the temporary wheel remained at zero bytes. A separate 1 MiB range request to the same official host succeeded at approximately 0.66 MB/s, implying over an hour for that wheel alone at the measured speed. The one installation attempt was interrupted with exit code 1 to hand off this long download to a normal terminal. The partial transcript is `storage/files/reports/cuda-install-20261219-194519.log`; it captured the script header but not pip's native progress, so the prepared script was revised to tee native output to its next log. No download was restarted. The only installed packages in the venv are pip 26.3.1 and setuptools 65.5.0. Torch, torchvision, Ultralytics, NumPy, OpenCV, Pillow, PyYAML, Pydantic, and pytest are **not installed**. `pip check` exits 0 because this minimal environment has no broken requirements; it does **not** establish AI readiness. The hardware CLI exits 1 with `ModuleNotFoundError: No module named 'localvision_ai'` because the script did not reach local-module installation. CUDA runtime, `torch.cuda.is_available()`, VRAM as seen by torch, allocation, matrix multiplication, and synchronization are **not verified**. No claim of CUDA readiness is made. Both verification scripts passed syntax checks, but neither CUDA computation ran.

The Python module still consists of `cli.py`, `datasets.py`, and `hardware.py`. The dataset adapter checks resolved YAML/split paths and class names, but no Python training, evaluation, inference, FastAPI, or artifact code exists. The Next.js importer stores version directories and immutable numeric class mappings. Phase 2 must hand the Python engine a validated directory/manifest and class mapping, not merely database IDs; the Python engine must not write application SQLite. Its current dataset loader does not yet validate individual labels or reproduce the web importer's full validation.

## Verification record

| Command/check | Actual result |
|---|---|
| SQLite backup API and backup `quick_check` | exit 0; `ok`, 274,432 bytes |
| `npm.cmd run build` after Tailwind changes | exit 0; Next 16.5.1 Turbopack, 17 static pages, 4 tracing warnings |
| `npm.cmd run typecheck` | exit 0 |
| `npm.cmd run lint` | exit 0 |
| `npm.cmd test` | exit 0; 3 files, 6 tests |
| `npm.cmd exec prisma migrate status` | exit 0; 3 migrations, up to date |
| Live login HTTP and CSS | both 200, utility rules present |
| Playwright Edge login/dashboard and isolated auth smoke | exit 0 after an initial temporary esbuild failure; anonymous redirect/401, login, dashboard and theme verified |
| `npm.cmd rebuild esbuild` | exit 0; restored the migrated esbuild runtime needed by `tsx`/admin script |
| Python 3.11 installation and venv creation | exit 0; Python 3.11.9; venv created |
| Initial venv `pip --version` | exit 1 under cp1252 due to Arabic path; rerun with `PYTHONUTF8=1` exited 0 |
| `& 'ai\install-cuda.ps1'` | exit 1 after manual interruption during the 3,273.1 MB torch wheel download; no torch wheel completed |
| `ai\.venv\Scripts\python.exe -m pip list --format=freeze` with `PYTHONUTF8=1` | exit 0; only pip 26.3.1 and setuptools 65.5.0 |
| `ai\.venv\Scripts\python.exe -m pip check` with `PYTHONUTF8=1` | exit 0, but AI dependencies absent |
| `ai\.venv\Scripts\python.exe -m compileall -q ai/src` | exit 0; Python source syntax valid |
| `ai\.venv\Scripts\python.exe -m py_compile ai/verify-cuda.py` | exit 0; verification script syntax valid |
| `ai\.venv\Scripts\python.exe -m localvision_ai.cli hardware` | exit 1; local package was not installed because the wheel did not complete |

## Startup and Phase 2 handoff

From the project directory, use `npm.cmd run dev` for development. After the owner initializes the administrator, open `http://localhost:3000/sign-in`. For a production run, use `npm.cmd run build` then `npm.cmd run start`. The existing live development process on port 3000 was not interrupted. Python dependencies, once installed, are invoked with `ai\.venv\Scripts\python.exe`; set `PYTHONUTF8=1` in PowerShell before pip or CLI work. **Remaining manual installation command:** `& 'D:\Work\Projects\شبكات عصبونية\ai\install-cuda.ps1'` from a normal PowerShell terminal. It will reuse pip's cache and create a timestamped log. After it exits successfully, inspect that log and run `ai\.venv\Scripts\python.exe -m localvision_ai.cli hardware` again. The initial attempt is no longer active; avoid concurrent or repeated downloads. This phase is incomplete until the dependencies and CUDA matrix operation are verified.

Phase 2 requirements: obtain a real annotated dataset with provenance and train/validation split; validate image/label mapping and immutable class indexes; run a real CUDA YOLO11n fine-tune and standalone evaluation/inference; persist checkpoint, config, metrics and sample detections; then implement localhost FastAPI endpoints with safe dataset/model/image manifests, job lifecycle/progress/cancel, result validation/persistence, and rendered prediction boxes. Do not call annotation previews predictions. ONNX/OpenVINO export follows the first proven model and remains optional for the initial training proof. No Phase 2 work began here.

Decisions made within the requested scope: used existing Tailwind/Turbopack packages instead of adding a PostCSS dependency; installed the trusted winget Python 3.11 package per user request; used an isolated browser database for administrator checks; and kept the actual SQLite database and its backup unchanged. The owner must decide whether this empty application database is the intended one and supply private administrator credentials before persistent account creation. The owner must also complete the single large dependency installation command above before CUDA verification can finish.
