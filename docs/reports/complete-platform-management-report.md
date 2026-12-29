# Complete Platform Management — implementation report

## Delivery status

The management milestone is implemented and passed code checks plus an isolated authenticated HTTP verification on the Windows workstation. The HTTP check also imported a portable package of the existing trusted YOLO11n checkpoint, explicitly validated it, and completed CPU inference on a real held-out image with **10 detections**. It used a separate SQLite copy and temporary artifact root; it did not retrain, download data, or change the owner's production records or model files. Visual browser acceptance and Pop!_OS hardware acceptance remain with the owner. No commit or push was made.

The additive migration `20261221180000_platform_management` was applied to the current local SQLite database after `scripts/backup-db.ts` created a consistent backup and passed `PRAGMA quick_check`. The verified backup is `storage/backups/localvision-platform-management-2026-12-22T12-52-42-436Z-103e31c9-6b0f-486b-be7d-684e107138be.db`. It is ignored by Git. Existing IDs, account rows, datasets, annotations, models, jobs, images and results were preserved.

## Implemented areas

| Area | Management behavior |
| --- | --- |
| Projects | Search, status filter, sort, pagination, counts and last activity; detail page, display-name/domain/description edit, archive/restore, and empty-project deletion after a dependency preview and exact-name confirmation. Project activity history is detached and retained on deletion. |
| Datasets and versions | Search, status filter, sort, split/image/class/annotation counts, version detail and existing interactive explorer, metadata/provenance/license edit, archive/restore, associated model/job list, and revalidation against local split paths and the AI engine. New uploads retain their exact original ZIP for authenticated download. Version deletion is blocked to protect imported data and historical experiments. Original YAML, labels and normalized training behavior are unchanged. |
| Classes | Search/filter/pagination, immutable mapping name and stable identifier, separate optional presentation label and description, persisted color, associated version/model counts, recorded annotation counts and saved detection counts. The class index and original names used by YOLO and models are never edited. |
| Models | Search/filter/sort/pagination; name/description/tags, creation and known training dates, architecture, epochs, size, validation metrics, provenance, readiness, archive/restore, authorized weights/package downloads and dependency-guarded record deletion. Raw checkpoint registration remains unverified. |
| Portable packages | Versioned ZIP manifest with relative paths, checkpoint, ordered mapping, selected training settings/provenance, available validation/test JSON and plots, and SHA-256/size for each artifact. Import validates every entry and checksum, rejects traversal/unlisted/oversized entries, handles duplicate names with a new version suffix, and registers **REGISTERED**, never trusted by import alone. Administrator validation requires the independently supplied SHA-256, a matching local manifest, an actual AI engine load, detection task and checkpoint class-name match before changing status to **VALIDATED**. The package does not require its training dataset for inference. |
| Image sources, batches and library | Source/batch name, description and archive controls; all image metadata is searchable, filterable by project/source/date, sortable and shown 24 per gallery page. Images support display-name edit, preview, same-project multiselection, original download, archive/restore and dependency-guarded deletion. Underlying files are removed only when no other image row references the same storage key. Existing duplicate-upload handling remains. |
| Jobs and results | Full training/analysis history with search, status, sort, pagination, actual timestamps/durations, config, worker log/progress inspection, error text, rename, archive/restore, cancellation of active jobs, retry as a **new** job and duplicate-settings prefill. Saved Results have project/model/date/class filters, rename, archive/restore, confirmed terminal-record deletion, interactive viewer, authorized original/raster download and existing JSON/CSV exports. Counts are detections across images, not unique objects. |
| System Status | Database connection/migration state, engine/version, Python/PyTorch/Ultralytics versions when the engine is online, local CPU/RAM, CUDA device/runtime, disk capacity and per-area storage usage. A read-only diagnostics preview lists missing references and potential model/image orphans. No automatic cleanup endpoint exists. |

## Pages, APIs, schema and safeguards

The main changed pages are Projects and its new detail page, Datasets and version detail, Classes, Model Registry, Image Sources/Image Library, Training and Analysis Jobs, Results, and System Status. Shared existing controls remain in use; the Evaluation and Interactive Vision Studio layouts were not redesigned. `src/components` adds focused management lists/cards/editors; `src/server` adds project dependency inventory, package inspection, job history, access checks and storage diagnostics.

New or expanded authenticated routes include `/api/projects/[id]`, `/api/dataset-groups/[id]`, `/api/datasets/[id]` and `/archive`, `/api/classes/[id]`, `/api/models/[id]` with `/weights`, `/package`, `/validate`, `/api/models/packages`, `/api/images/[id]`, `/api/sources/[id]`, `/api/batches/[id]`, and `/api/jobs/[id]` with `/retry` and `/logs`. Mutations require a Better Auth session and trusted Origin. The new FastAPI `/system` endpoint remains protected by the local engine token. Storage paths are scoped to authorized project directories and resolved through real paths before file downloads. Package extraction accepts only a strict allowlist of relative entries and verifies every checksum before writing. The Python model-validation endpoint now rejects a registered mapping that differs from the checkpoint's actual ordered class names.

The Prisma migration adds nullable dataset/version provenance and archive fields, a separate class presentation label, model description/tags/archive fields, source/batch descriptions, image display/archive fields, and job archive state. It does not alter stable keys, original class mappings or existing statuses. Project deletion checks dependencies inside a transaction before any cascading relation could run. Dataset version deletion always returns a clear conflict. Models and images with historical job references cannot be deleted; active jobs cannot be permanently deleted. Model/job deletion retains local artifact files for recovery, which diagnostics can report as potential orphans. Source images and trained weights are retained when a saved result record is deleted.

## Verification

- Final `npm run typecheck` and `npm run lint` passed with no errors or warnings.
- Final Vitest run: **33/33 tests in 13 files**. New tests cover additive migration preservation, package checksums and unsafe entries, project dependency deletion, storage file authorization and dry-run classification. Existing Roboflow, model trust and Vision Studio tests still pass.
- Final Python run: **10/10 tests**. The new test covers authenticated `/system` data and rejection of a wrong ordered checkpoint mapping. One upstream Starlette/httpx deprecation warning remains.
- Final `npm run build` passed with **zero filesystem tracing warnings**.
- `scripts/verify-platform-management.ts` ran against a consistent SQLite copy and temporary storage. It verified unauthenticated **401**, untrusted-origin mutation **403**, populated-project deletion **409**, empty-project create/edit/archive/restore/delete, dataset metadata and version delete guard, class presentation edit, image rename/archive/restore, shared-file protection, historical job rename/archive, trusted package export, unverified package import, explicit administrator trust validation, CPU Quick Test inference using the imported checkpoint, and System Status rendering. The imported model inferred without a registered dataset in the isolated storage root and returned **10 detections**. The production database and original weights were untouched by this check.
- After adding the stricter Python checkpoint-name comparison, a read-only validation of the existing trusted 50-epoch checkpoint passed with `valid=True`, `task=detect` and **12 ordered classes**. The isolated imported-model inference was completed before that final rule was added; the exact imported-package HTTP path with the final rule remains for owner acceptance.
- Read-only inspection confirmed the earlier isolated Vision Studio database and storage directory still exist, with no process command line matching their identifier. Their approved removal remains unresolved.

## Known limits and pending acceptance

- Browser automation was not retried: the prior Computer Use activity stopped because URL policy enforcement was unavailable. No restriction was bypassed. Responsive layout, light/dark styling, dialog focus, image interactions and full manual workflows require owner acceptance.
- Pop!_OS compatibility and actual Intel CPU latency are not claimed as tested. The CPU inference above ran on this Windows workstation.
- Earlier dataset imports did not retain the exact uploaded ZIP; the archive route reports this honestly. Newly imported versions preserve it. Metadata can be added to old versions without re-uploading.
- Image Library pagination currently paginates all loaded image metadata in the client. Very large libraries may need server-side paging and incremental filtering later.
- The storage diagnostics list is a conservative preview. Potential orphans are never deleted automatically; retained model, job and result artifacts may appear in it. The preview does not adjudicate whether a file should be removed.
- The new isolated HTTP run hit the same short Windows worker-log lock during teardown. It left `storage/platform-management-verify-13fbacdb8ac94045806b0b2ee228444b` after its temporary database was removed. The older `prisma/vision-studio-verify-463fa7bbac9a4c8ba4fd0ed1c39ba45e.db` and `storage/vision-studio-verify-463fa7bbac9a4c8ba4fd0ed1c39ba45e` also remain. A later request to remove the new directory was **rejected by automatic approval review as blocked by policy**. No alternative deletion method was attempted. These paths are ignored isolated verification data, not the production database or artifact root.

## Update and startup

No new Node or Python dependency or environment variable was introduced. Keep `.env`, the production SQLite database and `storage/files` on each computer. For an **existing** installation, stop both services, pull the code, install locked Node dependencies, make the SQLite backup, apply migrations and start services:

**Windows PowerShell**

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
npm.cmd ci
npx.cmd tsx scripts/backup-db.ts
npm.cmd run setup
npm.cmd run start:local
```

**Pop!_OS Bash**

```bash
cd ~/localvision-ai
git pull --ff-only
npm ci
npx tsx scripts/backup-db.ts
npm run setup
npm run start:local
```

On a fresh install with no database, omit the backup command and follow [README](../../README.md) for environment creation, selected CUDA/CPU Python requirements and administrator creation. `setup` is non-destructive for existing databases. No retraining or new dataset transfer is needed for the management update. See README for the new model-package workflow and the full 50-epoch experiment transfer path.

## Owner manual acceptance

- [ ] On Windows, sign in and confirm the previous projects, datasets, classes, 50-epoch model, evaluations, jobs and results remain visible. Check project list search/filter/sort/page, detail counts, edit, archive and restore.
- [ ] Open both Forklift and Construction PPE datasets; inspect split counts, validation issues, Explorer overlays and linked jobs/models. Edit metadata, rerun validation with the engine running, and confirm class indices and original `data.yaml`/labels are unchanged. A newly uploaded dataset should offer its original ZIP.
- [ ] Edit a class presentation label, description and color; confirm detection overlays use the color while the original YOLO class name remains unchanged.
- [ ] Rename/tag/archive/restore a model; verify real dates, status and provenance. Download a portable package, transfer it to a second project/installation, import it as unverified, compare the source SHA-256, explicitly validate as administrator, and run a CPU Quick Test without transferring the dataset.
- [ ] Manage source and batch descriptions; upload multiple images, inspect duplicate feedback, filter by project/source/date, rename and preview, select images for analysis, archive and restore, and download an authorized image. Confirm an image used by a saved job cannot be deleted.
- [ ] Inspect Training and Analysis Jobs history, configuration, actual times, logs and errors. Duplicate settings, retry a terminal job only when intentionally desired, and confirm the retry creates a new record. Check cancellation only on an owner-controlled active job; no training was started during this milestone.
- [ ] Search Results by project, model, date and detected class. Rename/archive/restore a saved result; open its viewer and download original/raster images plus JSON/CSV. Confirm source images and weights survive result-record deletion.
- [ ] Open System Status with the engine online and offline; confirm versions, devices, disk and storage counts reflect the computer. Inspect the dry-run findings without deleting any file.
- [ ] Restart both services and confirm management metadata, archive states, model trust, jobs and results persist. Repeat package import and CPU inference on Pop!_OS, recording actual local latency and visual behavior there.
