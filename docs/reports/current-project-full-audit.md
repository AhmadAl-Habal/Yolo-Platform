# LocalVision AI — current project audit

Audited 19 December 2026 at `D:\Work\Projects\شبكات عصبونية`. This is an inspection, not a claim that an AI model has run. No application source, credentials, database records, or stored artifacts were changed. `next build` refreshed generated `.next` output; Vitest used and removed its isolated test database.

## 1. Executive summary

The web platform compiles, its six unit tests pass, and its three SQLite migrations are current. Its source implements authentication, project and dataset import workflows, create-oriented catalog APIs, previews of **annotations**, and job **drafts**. The relocated database is valid but contains **zero users and zero application records**. There is no administrator account to sign in with. A live development response supplies CSS without Tailwind utilities; the unstyled login report is still reproducible. The Python project virtual environment is absent and Python is unavailable on PATH. No real dataset, weights, training, metrics, or inference results are present. The essential university neural-network deliverable has therefore **not** been demonstrated.

## 2. Repository, reports, and migration integrity

This directory has **no `.git` directory**. `git status --short` exits 128, so branch, tracked changes, commit history, and whether files were omitted during relocation cannot be determined. Recovering a Git checkout or metadata is a P0 task. The current tree includes `src/app`, `src/components`, `src/server`, `src/lib`, `prisma/schema.prisma` and three migrations, `scripts`, `tests`, `ai`, `docs`, `public`, `storage`, `node_modules`, and generated `.next`. Runtime/generated material includes `.env`, SQLite, `storage/files`, `.next`, `tsconfig.tsbuildinfo`, Python bytecode, and installed Node packages. No source-tree references to the previous `D:\شبكات عصبونية` path were found in `docs`, `src`, `ai`, `scripts`, `prisma`, `README.md`, or `.env.example`; generated caches may contain historical paths and are not source of truth.

All four prior reports were read: `phase-1-completion-report.md`, `phase-2-completion-report.md`, `web-platform-final-report.md`, and `ai-phase-1-completion-report.md`. Their web compilation and test claims are supported by this audit's checks. Their claim that an AI virtual environment existed applied to the old installation; it is absent here. The older README and architecture document say no Python module exists, while the three current Python source modules do exist. Prior sign-in tests used an isolated temporary database and never demonstrated a persistent administrator in this relocated database. The prior AI report explicitly says training did not happen. No report provides evidence of real completed model training.

## 3. Actual Windows environment

| Item | Observed |
|---|---|
| OS | Windows 11 Home, build `10.0.26300`; PowerShell 7.7.0 |
| CPU | Intel Core i7-12700H |
| RAM | 33,251,012 KiB visible (about 31.7 GiB); roughly 9–10 GiB free during inspection |
| GPU | NVIDIA GeForce RTX 3070 Laptop GPU; `nvidia-smi` reports 8,192 MiB VRAM and driver 621.47; Intel Iris Xe is also present |
| Disk D: | about 131.5 GB free during inspection |
| Node / npm / Git | Node 26.15.0, npm 11.21.3, Git 2.56.1.windows.2 |
| Python / launcher / pip | `python` resolves only to Windows Store app alias and reports Python not found; `py` and `pip` commands absent. `ai/.venv/Scripts/python.exe` absent. No `.venv` found under `D:\Work`. PyTorch/Ultralytics cannot be queried in a usable interpreter; no relevant installation is verified. |
| PowerShell policy | `LocalMachine=RemoteSigned`, other scopes undefined. `npm.ps1` ran successfully in this session, so the earlier block is not currently reproducible. Use `npm.cmd` in recovery commands to avoid policy dependence. |

The NVIDIA driver and GPU are visible; **CUDA PyTorch execution remains unverified**. `Win32_VideoController.AdapterRAM` is inaccurate for this GPU (about 4 GB); the 8,192 MiB figure is from `nvidia-smi`. The current training workstation matches the stated i7/RTX 3070/32 GB profile. The separate Intel demonstration workstation was not inspected.

## 4. Web application status

| Area | Status and evidence |
|---|---|
| Foundation, protected shell, dashboard | Implemented; App Router layouts and session gate; dashboard queries real DB counts and activity. No actual populated workflow was observed because DB is empty. Dashboard storage check calls `initializeStorage`, which can create directories. |
| Authentication, administrator initialization, sessions, protected routes | Implemented in Better Auth, `create-admin.ts`, server layout and API handlers; isolated sign-in test passes. **Live login is blocked** by absent user/account records. Bootstrap refuses to run if any user exists; it was not run during audit. |
| Light/dark theme, CSS/Tailwind | Theme code present. **Styling broken** in current development response: stylesheet returns 200 but lacks Tailwind utilities. Production CSS includes Tailwind base but still contains a literal `@tailwind utilities` and lacks generated utilities. No PostCSS config or Turbopack CSS loader is present. Installed Next 16.5.1 CSS guide specifies `@tailwindcss/turbopack` loader for dev, or `@tailwindcss/postcss` config for webpack. |
| Projects | Create, list, archive UI and protected CRUD API implemented. Edit/delete API exists, but UI is incomplete and permanent deletion may leave project files orphaned. |
| YOLO ZIP, validation, versioning, previews | Import service, validation, immutable class index JSON, version rows, validation details, protected preview route, and CSS annotation boxes implemented. Six tests include two ZIP validation cases. No real ZIP import verified in this database. Preview boxes are **ground-truth labels**, never predictions. |
| Classes, image sources, images/batches, Knowledge Base | Schema and protected create/list APIs; simple create forms. Image upload, SHA-256 deduplication and protected file retrieval/deletion code exists. Listing/editing, hierarchy controls, knowledge values and JSON import/export remain incomplete; no stored records to exercise. |
| Model registry | Opaque artifact upload/metadata registration API and simple form; no model validation, deployment or actual model. A `REGISTERED` record would not prove it is executable. |
| Training Studio and Inference Studio | Forms save generic `DRAFT` jobs. Run buttons disabled. Presets mention Nano/Small but do not select or execute YOLO11 weights; no training/inference orchestration. |
| Evaluation, results, settings | Placeholder pages under `[section]`; no evaluation or result visualization. |
| Jobs, system status, activity | Job schema and transition helper exist, but no queue, worker, polling, cancellation, recovery or result persistence. Dashboard shows DB/storage and a fixed `Not configured` AI state; it does not call engine health. Activity writes exist for several CRUD actions, but no standalone activity log UI. |

The fallback `[section]` page still contains old Phase 2 placeholder copy, but concrete routes override it. This is a documentation/UI consistency issue. CSS was checked by HTTP at `http://localhost:3000/sign-in`; a real interactive browser session was not completed. The login text is a generic client error that masks the server's specific failure; no password was tested or displayed.

## 5. Database and storage

`.env` defines `DATABASE_URL=file:../storage/localvision.db`, resolved relative to `prisma/schema.prisma` as `storage/localvision.db`; it also defines `STORAGE_ROOT=./storage/files` and `BETTER_AUTH_URL=http://localhost:3000`. A secret is set, but its value was not read into this report. Database file exists (274,432 bytes); `better-sqlite3` opened it with `readonly` and `fileMustExist`, and `PRAGMA quick_check` returned `ok`. `prisma migrate status` found three migrations and reported schema up to date. All application table counts are **zero**: User, Account, Session, Verification, AppSetting, Project, Dataset, DatasetVersion, ObjectClass, ModelRecord, ImageSource, ImageBatch, LibraryImage, KnowledgeField, KnowledgeRecord, Activity, Job. `_prisma_migrations` has 3 records. There are zero administrator and credential records. The database file and migrations survived, but previous *application data* cannot be confirmed as preserved; the current copy is empty. A database backup from the old location would need separate comparison.

`storage/files` has empty `datasets`, `images`, `models`, `training`, `analysis`, `reports`, and `tmp` directories. No stored file references can be broken because no application rows exist. No prior real datasets, uploaded images, model files, training artifacts, checkpoints, validation plots, inference output, ONNX exports, or OpenVINO artifacts were found there. `public` contains no relevant model or dataset assets. Synthetic test images/annotations in Vitest are fixtures, not an acquired dataset or predictions.

## 6. Python engine and hardware readiness

`ai/src/localvision_ai/cli.py` exposes `hardware` and `validate-dataset`; `datasets.py` checks Unicode-safe resolved paths, class mappings and split presence; `hardware.py` imports torch, reads CUDA device properties, and would run a CUDA matrix multiplication if installed. `pyproject.toml` lists torch, torchvision, ultralytics, NumPy, Pillow, OpenCV, PyYAML, Pydantic and pytest. `requirements/cuda.txt` points to the cu128 wheel index but leaves packages unpinned. The old `__pycache__` contains CPython 3.14 bytecode, which does not provide a runnable interpreter. There are no Python tests, installation scripts beyond README commands, FastAPI app, training/evaluation/inference modules, artifact manager, endpoint handlers, or completed model run. `hardware` cannot execute because Python/torch are missing.

Recommended recovery baseline: Python **3.11.x**, PyTorch **2.7.1+cu128**, Torchvision **0.22.1+cu128**, and Ultralytics **8.3.x**. This uses a mature interpreter while retaining ONNX/OpenVINO options. The PyTorch pair and cu128 Windows index are listed in [PyTorch's previous-version instructions](https://pytorch.org/get-started/previous-versions/); [PyTorch's current Windows guide](https://pytorch.org/get-started/locally/) lists supported Python and CUDA installation choices. [Ultralytics YOLO11 documentation](https://docs.ultralytics.com/models/yolo11/) documents `yolo11n.pt` training, and [its OpenVINO guide](https://docs.ultralytics.com/integrations/openvino/) includes YOLO11 export. The workstation driver is newer than the CUDA 12.8 wheel generation. CUDA-enabled PyTorch pip wheels bundle the runtime needed for normal training; a system-wide CUDA Toolkit is unnecessary unless compiling custom CUDA extensions. Final compatibility must be confirmed by actual import, CUDA tensor test, training and export after installation. No large download was made.

## 7. AI integration contract assessment

`src/server/ai/client.ts` and Zod schemas cover `/health`, `/hardware`, training/inference submission and job status/cancel, with 2.5-second timeout and unavailable fallback. The Python implementation supplies **none of these HTTP endpoints**. The web UI never submits jobs to this client; `saveDraft` accepts untyped arbitrary configuration and does not include a validated dataset version or model/image references. A state transition helper exists but is unused. No poller, persisted progress, result table, metrics schema, prediction boxes, artifact checksum verification, or model package creation exists. The documented dataset path and immutable class map are a useful base, but the request contract currently passes only IDs, while Python is forbidden from reading SQLite; it therefore lacks a safe resolved dataset manifest and class mapping. The inference request likewise supplies IDs without authorized image/model paths or bytes. Normalized YOLO center-coordinate labels are handled for dataset previews, but prediction coordinate format is not specified in the Zod response. Docs mention package manifest/checksum/metrics without an implementation or response schema. These are integration blockers.

## 8. Verification performed now

| Command/check | Result |
|---|---|
| `npm.cmd run typecheck` | exit 0 |
| `npm.cmd run lint` | exit 0 |
| `npm.cmd test -- --run` | exit 0; 3 files, 6 tests |
| `npm.cmd exec prisma migrate status` | exit 0; 3 migrations, up to date; read-only status command |
| Read-only SQLite `quick_check` and counts | `ok`; counts above |
| `npm.cmd run build` | exit 0; webpack build compiled, generated 17 static pages, enumerated dynamic routes |
| Live `GET /sign-in` and linked CSS | HTTP 200 / 200; HTML title LocalVision AI; CSS has no Tailwind utility rules |
| `python --version`, `py --version`, pip, project interpreter | Python unavailable, launcher missing, pip unavailable, project interpreter absent |
| Python tests and Playwright | Python tests do not exist and Python absent; no Playwright test file or browser installation found, so no E2E test ran |

Node dependencies are present. Unicode and spaces in the relocated path did not prevent TypeScript, lint, Vitest, Prisma status, or webpack build. A live server was already listening on port 3000; it was not interrupted. No new server was started. The prior reports' commands are historical and are not represented as current verification.

## 9. Current and proposed architecture

```mermaid
flowchart LR
  Browser --> Next[Next.js 16 / React / TypeScript]
  Next --> Auth[Better Auth]
  Next --> Prisma[Prisma]
  Prisma --> SQLite[(SQLite metadata and sessions)]
  Next --> Files[(Local filesystem)]
  Next -. typed Zod HTTP client; not invoked .-> FastAPI[Planned FastAPI localhost engine]
  FastAPI -. planned .-> Torch[PyTorch + CUDA / Ultralytics YOLO11n]
  Torch -. planned .-> Artifacts[(Weights, metrics, predictions)]
  Artifacts -. planned export .-> Portable[ONNX / OpenVINO on Intel workstation]
```

Next.js/React/TypeScript, Better Auth, Prisma/SQLite, local storage and Zod are installed and implemented for the web foundation. Tailwind is installed but its utility compilation is broken. Python source is present, while the Python interpreter, PyTorch, CUDA execution, Ultralytics and FastAPI service are absent/unverified here. YOLO11n is the desired first model; YOLO11s is an optional larger alternative, currently mentioned only in draft preset text. ONNX and OpenVINO are planned portability formats; neither is needed to prove the first CUDA model, and neither is implemented. A system CUDA Toolkit is not required for the proposed wheel-based baseline.

## 10. Academic readiness and risks

| Essential requirement | Current evidence |
|---|---|
| Neural network implementation | None executed or integrated |
| Real annotated dataset | None present |
| Actual training/fine-tuning | None completed |
| Evaluation | No real metrics |
| Object detection | No inference implementation/result |
| Demonstrable results | None |

The software platform is a useful optional addition but does **not** yet meet the essential neural-network requirements. Security/data-integrity concerns: `.env` and the database must remain private; there is no Git metadata or backup evidence; some create APIs perform minimal validation; model uploads are opaque and unverified; project deletion can orphan files; dataset import writes/extracts before the metadata operation completes and lacks a transactional filesystem rollback; job payloads lack authorized path/manifest resolution. These are code-level risks, not evidence of exploitation. Do not reset or migrate the empty database until the owner determines whether an older database backup contains wanted records.

## 11. Prioritized roadmap

Effort ranges are engineering estimates, assuming one developer and a small annotated dataset. Each row gives current status, dependencies and completion test.

| Priority / task | Status | Depends on | Effort | Acceptance criteria |
|---|---|---|---|---|
| P0 Recover Git checkout/metadata and compare old storage backup | Missing | Access to original remote/backup | 0.5–1 day | Branch/history known; data preservation decision documented; no existing data overwritten |
| P0 Fix Tailwind build path and verify login UI | Broken | Current Next guide; source change approval after audit | 0.5 day | Dev and production CSS contain used utilities; login visually styled in browser |
| P0 Install Python 3.11 and recreate `ai/.venv` | Missing | Python installer, disk/network | 0.5 day plus download | Interpreter, pip, torch/vision/Ultralytics import; no global-path assumptions |
| P0 Initialize administrator only after data recovery decision | Blocked; DB has zero users | Owner-supplied credentials and explicit approval | 0.25 day | One ADMIN plus credential account, successful login/session, registration closed |
| P1 Acquire/license and validate real annotated train/val dataset | Missing | Chosen domain and data source | 1–3 days | Real labels, split inventory, representative preview QA, documented provenance |
| P1 CUDA check and YOLO11n fine-tune | Missing | Python stack and dataset | 1–2 days plus compute | CUDA tensor check; `best.pt`, logs and reproducible config from completed real run |
| P1 Standalone evaluation and inference | Missing | Trained model/held-out data | 1 day | Real precision/recall/mAP, example detections, errors and input/output files retained |
| P2 Implement engine contracts, manifests and job execution | Missing | P1 proof, contract decisions | 3–6 days | FastAPI localhost endpoints; safe dataset/model/image path handoff; real state transitions and cancellation |
| P2 Persist metrics/predictions and display results | Missing | Engine execution | 2–4 days | Reopenable per-job metrics, boxes rendered against source images, no fixture data shown as predictions |
| P3 Export and validate ONNX/OpenVINO on Intel workstation | Missing | Proven P1 model | 2–3 days | Exported package, checksum, class map and successful Intel CPU inference compared with PyTorch |
| P3 QA and academic demonstration | Missing | P1–P3 workflows | 1–2 days | Fresh-start instructions, browser workflow tests, repeatable demo with real dataset/model/results |
| P4 Catalog CRUD, knowledge records, search/reports, YOLO11s | Partial/missing | Core demo stable | 3–6 days | User-facing workflows and focused tests for each selected feature |

**Shortest reliable path:** restore Python, select a small real labeled dataset, train YOLO11n on the RTX 3070, record validation metrics and standalone inference, then connect that known-working engine to the web UI. A full catalog or portability layer is not required for the first defensible university demonstration.

## 12. Recovery and startup commands for later use

Run only **after audit review and approval**. These are proposed commands, not commands executed during this audit. From PowerShell:

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
# Install Python 3.11 from python.org or an approved package source first.
py -3.11 -m venv ai\.venv
$env:PYTHONUTF8 = '1'
ai\.venv\Scripts\python.exe -m pip install --upgrade pip
ai\.venv\Scripts\python.exe -m pip install torch==2.7.1 torchvision==0.22.1 --index-url https://download.pytorch.org/whl/cu128
ai\.venv\Scripts\python.exe -m pip install 'ultralytics>=8.3,<8.4' numpy pillow opencv-python pyyaml pydantic pytest
ai\.venv\Scripts\python.exe -m pip install -e ai --no-deps
ai\.venv\Scripts\python.exe -m localvision_ai.cli hardware
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd exec prisma migrate status
# Only after confirming the current database is the intended copy:
npm.cmd run db:generate
npm.cmd run storage:init
# If and only if User and Account remain empty, supply private administrator variables and use npm.cmd run admin:create.
npm.cmd run dev
```

Do not run `db:migrate`, `db:deploy`, reset, `admin:create`, or model download against a possibly wrong data copy during recovery. For a later standalone proof after a real dataset is chosen and verified, Ultralytics documents the pattern `yolo train model=yolo11n.pt data=<approved-data.yaml> epochs=<chosen-count> imgsz=640 device=0`; evaluation and prediction must then use the resulting `best.pt` and real held-out inputs. This training command was **not executed**.

## 13. Recommended next milestone and decisions

Next implementation milestone, after review: recover the repository/data identity, repair Tailwind compilation, restore administrator access without touching a potentially older database, and establish a CUDA-capable Python 3.11 environment. Then complete a standalone YOLO11n training/evaluation/inference proof before web integration.

Owner decisions required: whether to recover an older Git repository and storage backup; which real labeled dataset/domain is acceptable for the course; whether to create a new administrator in this empty database if no backup is desired; approval to install Python and large AI dependencies; and approval to start feature/source changes after this audit. No such action was taken here.
