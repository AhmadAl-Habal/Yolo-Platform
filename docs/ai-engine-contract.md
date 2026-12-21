# Local AI engine contract

Next.js owns authentication, SQLite, project authorization, stored images, model registration, and job records. The Python service performs computation and stores its own job status, logs, and generated artifacts under `STORAGE_ROOT`. It does not open the application database.

The engine listens on `127.0.0.1:8000` by default. Every endpoint requires `x-localvision-token` matching `AI_ENGINE_TOKEN` (at least 32 characters). Next.js sends that header server-side through `src/server/ai/client.ts`; browser code never receives the token. The web base URL is `AI_ENGINE_URL`. Health calls time out after 2.5 seconds, hardware and status after 10 seconds, and submissions and results after 30 seconds.

## Endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /health` | `{status, version, apiVersion}` |
| `GET /hardware` | Available CPU and CUDA devices |
| `POST /datasets/validate` | Validate a dataset by `datasetKey` inside the authorized datasets area |
| `POST /models/validate` | Check a registered model artifact and sidecar checksum before loading |
| `POST /training/jobs` | Accept `{jobId, projectId, datasetVersionId, datasetKey, configuration}`; return job status immediately |
| `POST /inference/jobs` | Accept `{jobId, projectId, modelId, modelKey, imageIds, imageKeys, confidence, iou, device}`; return job status immediately |
| `GET /jobs/{id}` | State, actual progress, current epoch, elapsed time, latest metrics, and error where available |
| `GET /jobs/{id}/results` | Completed training evaluations or structured inference predictions |
| `GET /jobs/{id}/logs` | Tail of the worker log |
| `POST /jobs/{id}/cancel` | Stop the worker process tree and mark the job cancelled |
| `GET /artifacts/{area}/{key}` | Byte size and SHA-256 for an authorized artifact |

Training and inference requests use the Zod schemas in `src/server/ai/contracts.ts`. Job states are `queued`, `running`, `completed`, `failed`, `cancelled`, or `interrupted`; progress is 0–100. Next.js persists the uppercase equivalent in Prisma. Submitting the same job ID again returns its existing status. The engine permits one active CUDA job, so a second CUDA submission receives HTTP 409.

The engine accepts keys scoped to `datasets`, `models`, and `images`, never arbitrary paths or shell commands. A model must have a matching SHA-256 sidecar manifest before its trusted checkpoint is loaded. Inference results contain class index/name, confidence, pixel `xyxy`, normalized YOLO center `xywh`, image dimensions, processing duration, and an annotated image key. The web app validates job and result shapes, stores references, and serves annotated images through authenticated routes.

Workers are separate Python processes. Their status, logs, checkpoints, and results survive a web or engine restart. An active job whose worker has exited is marked `interrupted`. A queued job with no worker after 30 seconds is also marked `interrupted`. Jobs that were already completed keep their artifacts and can be viewed without the engine.
