# Advanced Training Studio milestone report

## Delivery and evidence

The Training Jobs page now has a separate official Base Model Registry and a multi-section training form. The registry is deliberately separate from project-trained and imported models. It shows all five official YOLO11 **detection** variants supported by the installed Ultralytics 8.3.253 package. A model without installed weights is shown as unavailable for pretrained initialization; its architecture definition can still be selected for scratch training. Project models must pass the existing trusted-manifest check before custom fine-tuning. No existing trained model, database row, dataset or historical run was replaced.

| Official model | Parameters | Published COCO val2017 mAP50–95 | Compute | Release file size |
| --- | ---: | ---: | ---: | ---: |
| YOLO11n | 2.6 M | 39.5% | 6.5 GFLOPs | 5,613,764 bytes |
| YOLO11s | 9.4 M | 47.0% | 21.6 GFLOPs | 19,313,732 bytes |
| YOLO11m | 20.1 M | 51.5% | 68.1 GFLOPs | 40,684,120 bytes |
| YOLO11l | 25.3 M | 53.4% | 87.2 GFLOPs | 51,387,343 bytes |
| YOLO11x | 56.9 M | 54.7% | 195.3 GFLOPs | 114,636,239 bytes |

These are **published reference measurements on COCO at 640 px**, not LocalVision evaluation results or speed predictions for either workstation. The figures and COCO 80-class pretraining are from the [official YOLO11 model documentation](https://docs.ultralytics.com/models/yolo11/). File sizes and the fixed artifact URLs are from the [official v8.3.0 release](https://github.com/ultralytics/assets/releases/tag/v8.3.0). The installed package's `cfg/models/11/yolo11.yaml` and `cfg/default.yaml` were inspected; YOLO11n scratch architecture construction was loaded locally. Only YOLO11n received a real training run in this milestone. The larger variants are accepted by the engine but their memory fit and end-to-end execution remain unmeasured on this hardware.

Ultralytics documents [AGPL-3.0 and Enterprise licensing](https://www.ultralytics.com/license). The owner must check the terms for any private or commercial deployment. The registry links the license and official source rather than treating a weight download as license approval.

## Installation, trust and storage

`GET /api/base-models` exposes catalog and measured local state to a signed-in user. `POST /api/base-models/{id}` starts or cancels an explicit installation; `DELETE` removes a managed weight only when no active training job uses it. The corresponding authenticated engine endpoints use a fixed YOLO11n/s/m/l/x allowlist and official GitHub release base URL. Downloads stream to a `.partial.pt` file, report bytes and percentage against the published release size, validate the final file size and loaded detection task/variant/80-class structure, then atomically replace the managed weight and persist its SHA-256. Failed, cancelled or engine-interrupted transfers remain distinct from installed state and can be retried. Installed files are rehashed before training. The official release currently does not publish a SHA-256 digest, so source authenticity cannot be checked against an upstream digest; the recorded local hash protects subsequent use. No network download was performed in this milestone.

Managed weights and status JSON are under ignored `storage/files/base-models/`; they remain usable offline. The pre-existing root `yolo11n.pt` was identified by its previously recorded SHA-256 `0ebbc80d4a7680d14987a577cd21342b65ecfd94632bd9a8da63ae6417644ee1`, exact official-release size, and a successful local load as an 80-class detection checkpoint (`person` through `toothbrush`, scale `n`). The catalog labels this as an **identified existing local artifact**, not as one whose SHA was confirmed by Ultralytics. It is reused in place, with no duplicate weight file. Managed removal does not delete this legacy root file. Importing arbitrary remote URLs or treating an unvalidated project checkpoint as official weights is unsupported.

## Training modes, settings and preflight

- **Pretrained:** Requires an installed, checksum-verified base checkpoint matching the chosen architecture. Training no longer relies on Ultralytics' implicit weight download.
- **Custom fine-tuning:** Starts a new run from a validated same-project checkpoint with a trusted manifest, compatible detection task and architecture. The source is preserved. When target class names differ, preflight warns that Ultralytics adapts the detection head. The one-epoch smoke observed the real `nc=80` to `nc=1` head adaptation.
- **Scratch:** Builds YOLO11 from its installed architecture YAML with `pretrained=False`; no checkpoint is loaded. A local YOLO11n YAML construction succeeded. A complete scratch training job was not run.
- **True resume:** Only an interrupted job with an authorized `weights/last.pt`, remaining epochs, matching dataset/class mapping, original device/settings, and serialized optimizer and epoch state is eligible. The engine invokes Ultralytics `resume=True` on that run and records resume events. The finalized smoke checkpoint was correctly rejected because completed runs are not resumable. Eligibility passed a synthetic optimizer-state fixture; end-to-end resume of a naturally interrupted real run awaits an owner-controlled case.

The form forwards validated learning rate, optimizer, weight decay, momentum, warmup, mosaic, MixUp, rotation, horizontal flip, frozen layers, deterministic mode, cache mode, checkpoint interval, AMP, workers, seed, patience and basic settings to Ultralytics. Auto optimizer overrides requested learning rate and momentum in Ultralytics 8.3.253; the form disables those two inputs in Auto mode and new run metadata records the resolved optimizer/defaults. Five editable starting presets are provided, with optional custom presets stored in that browser's local storage. Presets do not claim an accuracy or duration result. Duplicating a historical configuration remains available.

Before queueing, the authenticated preflight checks the READY dataset and normalized YAML, non-empty train/validation image splits, valid labels and class mapping, annotation balance, trusted source and mode, CUDA availability when requested, and free storage. It emits separate errors and warnings. The selected device never silently falls back to CPU. Real existing dataset checks:

| Dataset | Train / val / test images | Train / val / test annotations | Preflight |
| --- | --- | --- | --- |
| Forklift YOLO11 import | 261 / 26 / 11 | 261 / 26 / 12 | Ready, no warning |
| Construction PPE import | 800 / 100 / 100 | 11,902 / 1,484 / 1,477 | Ready; class imbalance warning |

The original `data.yaml`, labels, class order and licensing metadata are unchanged. The normalized `training.yaml` is generated within the dataset root. Roboflow `../train/images` and `../valid/images` paths were resolved inside the authorized root during verification.

## Monitoring and experiment records

New runs persist submitted configuration with defaults, the effective forwarded Ultralytics settings, resolved optimizer information when available, source base/model identifier and checksum, class order, Python/PyTorch/Ultralytics versions, device, UTC start/finish, duration, completed epochs, checkpoint paths and SHA-256 values. The model registry notes and portable package carry safe selected provenance and advanced settings; historical models without those fields remain readable. Evaluation shows initialization and advanced settings and compares real hardware selection and metrics, retaining the existing different-dataset warning.

The per-job page displays authoritative state, recorded epoch and progress, measured duration/observed ETA when available, training and validation loss, mAP, precision/recall charts from `results.csv`, a bounded incremental worker log, and sampled GPU peak/process RAM/system CPU/system RAM when available. GPU memory is sampled in the training process at epoch end. System CPU/RAM are machine-wide measurements, not per-job claims. The page handles queued, running, failed, interrupted, cancelled and completed jobs; cancellation uses the existing worker process controls. Completed jobs link to Evaluation, Quick Test, portable export and a new fine-tuning form. The trained checkpoint is registered under its job name. Validation and held-out test outputs stay separately labeled. A checkpoint alone never changes a failed/interrupted job to completed.

There is **no database migration** and no new dependency. `Job.configurationJson`, run metadata, and `ModelRecord.notes` hold the additive experiment fields. No database reset or backup was needed because no schema migration was applied.

## Actual verification

Verification ran on **Windows 11 Home 10.0.26300**, Node 26.15.0, npm 11.21.3, Next.js 16.5.1, Python 3.11.9, PyTorch 2.7.1+cu128, Ultralytics 8.3.253, and an NVIDIA GeForce RTX 3070 Laptop GPU with 8 GiB. Pop!_OS and Intel Iris Xe were **not** tested. No additional official model or dataset was downloaded.

The isolated run [`storage/files/runs/advanced-studio-smoke-20261222`](../../storage/files/runs/advanced-studio-smoke-20261222) used the existing Forklift dataset and local YOLO11n checkpoint, one epoch, 320 px, batch 4, zero data workers, CUDA, AMP, seed 42 and Auto optimizer. It completed normally in **23.58 s** and recorded one row in `results.csv`. Ultralytics selected AdamW at initial learning rate 0.002 and momentum/beta1 0.9; this exposed the Auto override addressed above. `best.pt` and `last.pt` both exist (5,451,665 bytes). `best.pt` loaded as a one-class `forklift` detection model and matched manifest SHA-256 `ce4a08abae85cefc23b8222df14551a8b19ec3aae841bd34f1e32f0b41e8f17c`.

| Split | Images | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Validation (standalone) | 26 | 0.87396 | 0.34615 | 0.72844 | 0.36882 |
| Held-out test (standalone) | 11 | 0.81908 | 0.75493 | 0.83305 | 0.46081 |

The two split evaluations and plots are saved under `evaluation-val` and `evaluation-test` in the smoke run. One held-out image was inferred on CUDA, producing a structured prediction and annotated image; it had **zero detections** at confidence 0.25, which is an actual result of this one-epoch model. It is not an accuracy target or representative of the earlier 50-epoch model. Training/evaluation/inference operated directly on artifacts without adding a production database job or replacing the 50-epoch model.

Automated verification: `npm run typecheck`, `npm run lint`, `npm test` (36 tests), `ai/.venv/Scripts/python.exe -m pytest ai/tests -q` (16 tests), and `npm run build` passed. The tests include the catalog allowlist/states, download size/checksum behavior with mocked network, all five configuration variants, mode validation, optimizer-state resume eligibility, Roboflow dataset preflight, protected engine routes, portable package checks, and existing inference/training regressions. An authenticated web browser flow, an actual large-weight download/cancellation, larger-model training, and Linux CPU execution remain for owner acceptance.

The first standalone validation attempt from a PowerShell stdin script hit Windows multiprocessing's `<stdin>` spawn limitation. The engine's `evaluate()` path now sets zero data workers for reliable local validation, and the smoke validation and independent test were completed afterward. A relative project path in the one-off recovery command created an extra ignored plot directory at `runs/detect/storage/files/runs/advanced-studio-smoke-20261222/evaluation-val`; its plots were copied into the correct smoke evaluation folder. A single cleanup attempt for that duplicate was **rejected by automatic policy** as a blocked recursive removal. No bypass was attempted; the extra ignored folder remains. It is not referenced by the application.

## Update and acceptance

On Windows, stop both services, pull in GitHub Desktop, retain `.env`, SQLite and `storage/files`, then from the clone run `npm.cmd run start:local`. On a fresh installation, follow the README's Windows CUDA install and `npm.cmd run setup`/`admin:create` steps. On Pop!_OS, stop services, run `git pull --ff-only` and `npm run start:local`; on a fresh installation, follow the README's CPU-only PyTorch and database setup commands. Run `npm ci` and the appropriate Python requirements commands only when dependency definitions changed. No migration command is required for this milestone. Existing 50-epoch model transfer and registration remain documented in the README; optional managed base weights can be transferred with their status JSON and checked SHA-256, with no retraining.

Manual owner checklist:

1. Sign in and open Training Jobs. Confirm all five catalog entries, published-versus-local labels, existing YOLO11n identification, source/license links and zero automatic downloads.
2. Explicitly install one desired base weight; watch bytes/progress, cancel/retry, and remove it only after it is idle. Confirm offline re-use after an engine restart.
3. Choose Forklift or Construction PPE, inspect a preset, edit settings and run preflight. Confirm split counts, warnings and blocking errors for missing weights, mismatched project/model and unavailable CUDA.
4. Start an owner-controlled short experiment. Refresh its detail page during execution; check status, charts, log increments, resource samples and cancellation. Confirm a completed job registers a named validated model and separately labeled validation/test metrics.
5. Use **Fine-tune** on a validated model and confirm source preservation and class-mapping warning. Check that scratch mode does not fetch weights. For a real interrupted run with optimizer state, check true resume eligibility; confirm finalized runs are rejected.
6. Open Evaluation, Quick Test and Model Registry export; verify provenance and advanced settings for the new run and that historical 50-epoch results remain intact.
7. On Pop!_OS, repeat the UI/preflight with CPU selected and test inference with the transferred 50-epoch model. Record actual Linux hardware behavior before claiming Linux acceptance.

The next Generic Knowledge Base and Detection Linking milestone has not started. No commit or push was made.
