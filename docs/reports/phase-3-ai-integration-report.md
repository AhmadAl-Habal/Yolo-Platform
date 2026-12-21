# Phase 3: local AI engine and web integration

## Delivered

The Next.js platform now talks to a real authenticated FastAPI service. Training and inference run in separate Python worker processes, so HTTP requests return promptly. Jobs, logs, checkpoints, evaluations, annotated images, and structured predictions persist under the configured storage root. The web application synchronizes job state into Prisma and registers a model when dashboard training completes. There are no simulated jobs or metrics.

The existing 50-epoch YOLO11n experiment and Construction PPE dataset were imported as an **imported completed experiment**, with no fabricated dashboard training job. Training Studio supports validated dataset selection, YOLO11n/YOLO11s base models, epochs, image size, batch, workers, CUDA/CPU, AMP, patience, and seed. It displays actual epoch progress, available loss/mAP values, elapsed time, an estimate after enough measured epochs, cancellation, and completed or failed jobs. Inference Studio supports upload or existing images, trained model selection, thresholds, CUDA/CPU, job monitoring, and saved results. Results show original and annotated images, labels, confidence, counts, class distribution, per-image time, source filename/batch where present, filtering, and JSON/CSV export.

This checkout uses Python 3.11.9, FastAPI 0.168.3, Uvicorn 0.58.0, httpx 0.29.0, PyTorch 2.7.1+cu128, and Ultralytics 8.3.253 on an NVIDIA RTX 3070 Laptop GPU. The existing CUDA-capable virtual environment was reused; PyTorch and Ultralytics were not reinstalled.

Evaluation lists multiple completed models and separates validation from held-out test precision, recall, mAP50, and mAP50–95. It also shows per-class test results, training and validation loss, epoch history, plots, confusion matrix, checkpoint, configuration, and duration. The dashboard, model registry, and system status show real data and engine connectivity. Existing project, dataset, image, authentication, and storage workflows were reused. No Prisma migration was required.

## Engine and job contract

The FastAPI application is `ai/src/localvision_ai/api.py`; worker entry point is `api_worker.py`. The typed client and Zod contracts are `src/server/ai/client.ts` and `contracts.ts`. Full request and response details are in [the AI engine contract](../ai-engine-contract.md).

| Endpoint | Operation |
| --- | --- |
| `GET /health`, `GET /hardware` | Version, readiness, CPU/CUDA capability |
| `POST /datasets/validate`, `POST /models/validate` | Validate registered datasets and trusted checkpoints |
| `POST /training/jobs`, `POST /inference/jobs` | Submit real work and return the job ID immediately |
| `GET /jobs/{id}`, `GET /jobs/{id}/results`, `GET /jobs/{id}/logs` | State/progress, completed results, log tail |
| `POST /jobs/{id}/cancel` | Stop the worker process tree |
| `GET /artifacts/{area}/{key}` | Authorized artifact size and SHA-256 |

Job IDs are idempotent at the engine. One active CUDA job is permitted. The engine checks worker PID and command line when reconciling active jobs; stale workers and abandoned queued jobs become `interrupted`. Status writes use unique temporary files and atomic replacement with a short Windows file-lock retry. Next.js stores job state, configuration, errors, and result references in the existing `Job` table. The imported historical experiment is a `ModelRecord`, not a `Job`.

The service binds `127.0.0.1`. Every engine endpoint requires a long local service token sent only from Next.js server code. Dataset/image/model keys are confined to authorized storage areas. Models require a matching SHA-256 sidecar before a trusted checkpoint is loaded. Browser routes require Better Auth sessions, and annotated images and plots are served through authenticated routes. Public registration remains disabled. Neither the production administrator's credentials nor the production database were reset.

## Imported artifacts

The idempotent `npm.cmd run import:phase2` workflow uses the existing YOLO ZIP importer and model registry. Repeated production and isolated test imports produced the same records without duplicates. It reads class mappings, metrics, and configuration from saved artifacts.

| Item | Value |
| --- | --- |
| Dataset ZIP | `storage/files/datasets/construction-ppe-v1-import.zip` |
| ZIP SHA-256 | `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b` |
| Dataset | 800 train, 100 validation, 100 held-out test images; 14,863 annotations; 12 classes |
| License | CC BY 4.0, Ultralytics Construction-PPE; attribution and original README retained in the package |
| Training run | `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a` |
| Trusted checkpoint | `storage/files/models/cmxvhkxab0000w1qc4394j1k6/phase2-yolo11n-best.pt` |
| Checkpoint SHA-256 | `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553` |
| Training | 50 epochs, YOLO11n, 640 px, batch 8, CUDA, AMP; 2,755.16 seconds |
| Independent test | precision 0.86272, recall 0.70009, mAP50 0.76689, mAP50–95 0.54872 |

The production import created project `cmxvhkxab0000w1qc4394j1k6`, dataset version `cmxvhl03q0004w1qcauwjz87v`, and model `cmxvhl07w000ww1qc30yxgk1t`. The existing smoke run and all Phase 2 artifacts remain intact.

## End-to-end verification

Browser verification used a separate SQLite database and storage root under `storage/phase3-test`, with a disposable administrator. The production administrator and database were untouched. The isolated import was repeated successfully. Login, a connected engine and RTX 3070 Laptop GPU, dataset/model registration, the imported 50-epoch evaluation, image upload, jobs, and result pages were observed in the browser.

| Workflow | Observed result |
| --- | --- |
| Dashboard training | One real CUDA epoch at 320 px, batch 8, 2 workers, AMP; job `cmxvi67sm0001w1q0xq7p7enn` completed in 53.7 s and registered a validated checkpoint. |
| Short-run validation | Precision 0.999, recall 0.039, mAP50 0.129, mAP50–95 0.092. |
| Short-run held-out test | Precision 0.993, recall 0.042, mAP50 0.128, mAP50–95 0.092. This one-epoch result is an integration smoke test, not the production model. |
| CUDA inference | Two uploaded held-out images, 29 detections, 1.24 s batch time; annotated image and predictions saved. |
| CPU inference | The same two images, 29 detections, 1.36 s batch time; annotated image and predictions saved. This measures the current workstation only. |
| Cancellation | A running three-epoch test job was cancelled through Training Studio; status became `CANCELLED` and its worker process exited. |
| Restart persistence | After stopping and restarting both services, the saved CPU result and annotated image reopened correctly. |
| Disconnected mode | With the engine unavailable, System Status showed `unavailable` and the web application and saved jobs remained accessible. |
| Authorization | Unauthenticated `GET /api/jobs` and `GET /health` returned HTTP 401. |
| Interrupted state | API integration tests confirmed orphaned running and abandoned queued jobs become `interrupted`. |

The first inference submission exposed a Windows race in concurrent status-file replacement. That job's worker completed, and the database record was reconciled to the real completed result. Unique temporary status files fixed the race; a later fresh CPU submission returned HTTP 202 and completed normally. The result viewer's annotated image route was also corrected and visually verified with bounding boxes after restart.

Pages available for review after startup: `/dashboard`, `/datasets`, `/models`, `/evaluation`, `/training-jobs`, `/analysis-jobs`, `/results`, and `/system-status`. The isolated test results remain under `storage/phase3-test/files` and its SQLite database, separate from production records.

## Checks

| Check | Result |
| --- | --- |
| TypeScript `npm.cmd run typecheck` | Passed |
| ESLint `npm.cmd run lint` | Passed |
| Vitest `npm.cmd test` | 4 files, 7 tests passed |
| Python `ai/.venv/Scripts/python.exe -m pytest ai/tests -q` | 7 tests passed; one upstream Starlette deprecation warning |
| Next.js `npm.cmd run build` | Passed with Next.js 16.5.1 and Turbopack |
| Result contract check | Saved real training and CPU inference results passed the Zod result schemas |
| Real browser verification | Login, import, evaluation, CUDA/CPU inference, one-epoch training, cancellation, restart persistence, offline state |

Python tests include an unrelated generic dataset fixture and contract/serialization checks. TypeScript catalog and UI logic use database class mappings and project records; no fixed Construction PPE class names or counts are required. The short browser training reused the validated dataset rather than repeating the 50-epoch experiment.

## Startup and reproduction

From PowerShell:

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run import:phase2
npm.cmd run start:local
```

The web app is at `http://localhost:3000` and the local engine at `http://127.0.0.1:8000`. The combined command starts Next.js in development mode. The import can be rerun without creating duplicates. The existing `ai/.venv` is used directly; no PowerShell activation or execution-policy change is needed. To run services separately, use `npm.cmd run start:engine` in one PowerShell window and `npm.cmd run dev` in another. `AI_ENGINE_PORT` and `WEB_PORT` can override the defaults if `AI_ENGINE_URL` and `BETTER_AUTH_URL` are set to match.

For a new setup, copy `.env.example` to `.env`, set `BETTER_AUTH_SECRET`, and generate a random `AI_ENGINE_TOKEN` of at least 32 characters. Do not place the token in browser-visible environment variables. The present checkout already has its local token configured. Keep `DATABASE_URL` and `STORAGE_ROOT` pointed to the same application storage when importing and starting both services.

If the status page reports the engine unavailable, check that `start:engine` is running, the ports match, and `AI_ENGINE_TOKEN` is configured. If CUDA is unavailable, select CPU for inference or training. Worker logs and status are under `storage/files/engine-jobs/{jobId}`; checkpoints and evaluations are under `storage/files/runs/job-{jobId}`. Stop services with Ctrl+C in their PowerShell windows; the combined launcher stops its child processes.

At report completion, the production `start:local` launcher was running; the authenticated engine health endpoint and web sign-in route both returned HTTP 200.

## Remaining limitations and QA

The separate Intel i5/Iris Xe demonstration workstation has not been tested in Phase 3. A full portability check there should verify Python environment creation, CPU inference time, image uploads, and the local startup scripts. Training progress is updated at measured epoch boundaries, so a single long epoch can remain at 0% until it finishes. The one-epoch model has low recall and is only an integration check; use the imported 50-epoch checkpoint for meaningful demonstrations. Deployment-grade service supervision, broader multi-user authorization, and additional workload stress testing remain future QA. OCR, tracking, and ONNX/OpenVINO optimization were outside this phase.
