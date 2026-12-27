# Full scope and publication audit

## Executive summary

**The original university scope is not fully satisfied.** Local object detection, saved analyses and project-scoped Knowledge Base links exist, and the 50-epoch Construction PPE experiment has real measured results. Automatic identifier extraction, automatic plate-to-vehicle association and automatic lookup are missing. Manual entry is useful but does not fulfill that requirement. This is an academic-scope finding; private publication of the current source can proceed if its limitations are clearly stated and the owner reviews the proposed files.

This audit checked current source, migration status, Git state and existing artifacts. Previous milestone reports provide historical test evidence; they do not establish a fresh end-to-end pass in this audit. No training, model download, database mutation, staging or publication was performed.

## Original scope against evidence

| Requirement | Status | Evidence and limitation |
| --- | --- | --- |
| Upload one or multiple images | Implemented and previously verified | `src/components/quick-test-model.tsx`, `src/components/image-organizer.tsx`; prior demo API report. |
| Run a locally trained YOLO detector | Implemented and previously verified | `ai/src/localvision_ai/inference.py`; real CPU/CUDA artifacts in `storage/qa-release-inference/`. |
| Detect objects and boxes | Implemented and previously verified | Same inference output includes class, confidence and pixel/normalized boxes; `src/components/vision-studio.tsx`. |
| Automatically extract a meaningful identifier | **Missing** | No OCR pipeline found in `ai/src` or Knowledge Base linking source. The user manually enters identifiers. |
| Search database by identifier | Partially implemented | `src/server/knowledge/linking.ts` uses a project-scoped exact lookup after manual input; no extractor invokes it. |
| Retrieve associated information | Implemented and previously verified | Class or manually selected identifier record appears in the detection inspector; see `scripts/verify-knowledge.ts` and prior report. |
| Display image, detection and linked information | Implemented and previously verified | `src/components/result-viewer.tsx`, `src/components/vision-studio.tsx`; visual review was limited. |
| Save and reopen analysis | Implemented and previously verified | Quick Test save and batch result snapshots in `src/server/quick-test.ts` and `src/server/knowledge/linking.ts`; previous isolated restart check. |
| Other domains | Partially implemented | Custom YOLO dataset and configurable records exist; actual accuracy and automated identifier recognition require domain-specific data and verification. |

## Identifier pipeline audit

The current checkpoint's ordered 12 classes include `forklift`, but no generic vehicle or plate class (`storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/manifest.json`). Forklift detections are present in prior real inference; car and plate detection have not been demonstrated with this model. A different detector trained for vehicle and plate classes could detect both in one forward pass, but it would still need separate OCR and a validated plate-to-vehicle association. Multiple vehicles can have overlapping boxes; containment/overlap with spatial constraints, explicit ambiguity handling and user correction are needed, and cannot guarantee correct association.

YOLO produces object classes and boxes; a plate detector locates the plate; OCR recognizes characters in a crop; a class association returns generic information for a category; manual identifier linking searches by a person-provided value. Automatic extraction and lookup would connect these steps. Current `identifierKey` trims, applies Unicode NFKC and case-folds (`src/lib/knowledge.ts`); it does not implement jurisdiction-specific plate rules. `identifierMatch` queries `projectId` plus normalized key (`src/server/knowledge/linking.ts`), and `matchIdentifier` supplies unmatched/ambiguous/archived states. SQLite enforces unique non-null project identifier keys (`prisma/schema.prisma`); ambiguity handling remains defensive. A user can manually correct/link a record; saved `KnowledgeDetectionLink` records retain an identifier, method, actor/time and snapshot. Detection confidence is kept separate from database matching; no OCR confidence exists.

Minimum future work: obtain a properly licensed, representative annotated vehicle/plate dataset and independent test images, and train or obtain a trusted compatible detector; add a local OCR dependency and separately licensed model with offline CPU support; crop and optionally deskew plate regions, associate plates with vehicles with an explicit uncertain state, normalize using documented jurisdiction rules, then call the existing project-scoped lookup. Store original OCR text, normalized candidate, OCR confidence, association evidence, manual corrections and snapshot separately from YOLO confidence. Verify multiple vehicles, occlusion, lighting, perspective, international scripts, unknown and ambiguous records, malicious/unreadable input, restart persistence and CPU latency on both target machines. Measure detection, recognition and end-to-end match quality separately. OCR and weights were not installed or evaluated here.

## Feature inventory and verification boundaries

| Module | Current implementation and evidence | Remaining verification |
| --- | --- | --- |
| Authentication, Dashboard, Projects | `src/server/auth.ts`, platform pages and `src/server/projects/`; prior isolated sign-in and responsive review. | Full session expiry, sign-out, project CRUD and mobile acceptance. |
| Dataset import, Roboflow, Explorer, classes | `src/server/datasets/yolo.ts`, `service.ts`, `dataset-explorer.tsx`; regression tests cover splits and path checks; project colors and class mapping implemented. | Owner import and large dataset visual checks; older original ZIP may be unavailable. |
| Base registry, training modes, monitoring, checkpoints | `ai/src/localvision_ai/base_models.py`, `training.py`, `src/components/advanced-training-studio.tsx`; prior one-epoch CUDA test and preflight. | Actual interrupted-run resume, long-running install/cancel and owner training controls remain open. |
| Evaluation, model registry, portable package | `evaluation-dashboard.tsx`, `src/server/models/readiness.ts`, `portable-package.ts`; prior stored metric and trust checks. | Fresh cross-machine package workflow and full chart acceptance. |
| Image Library, Quick Test, batch, Results, viewer | `image-organizer.tsx`, `quick-test-model.tsx`, `result-viewer.tsx`; prior isolated CPU single/batch and restart, limited browser view. | Owner full interactions, downloads and Windows/Linux visual acceptance. |
| Knowledge, class/manual links, CSV, historical metadata | `src/lib/knowledge.ts`, `src/server/knowledge/linking.ts`, `knowledge-manager.tsx`; prior isolated linking, CSV and snapshot verification. | Automatic extraction absent; manual correction and snapshot behavior need owner acceptance. |
| Settings, device, demo | `src/app/(platform)/system-status/`, `scripts/start-local.mjs`, `scripts/setup-academic-demo.ts`; prior Windows device and demo checks. | Actual Pop!_OS CPU setup, transferred artifacts and inference pending. |

## Real AI evidence

`run.json` reports completed YOLO11n, 50 epochs, 2,755.16 seconds, 640 image size, batch 8, workers 2, CUDA, AMP, patience 15 and seed 42. The Construction PPE dataset has 800/100/100 train/validation/test images and 11,902/1,484/1,477 annotations, with 12 ordered classes. The validation and test groups were split from the original source validation set. The trusted checkpoint's SHA-256 was recomputed as `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`, matching `manifest.json`; this validates integrity against the local manifest, not upstream provenance. Prior base-model report identifies local official YOLO11n weights by size, local hash and structure; no publisher digest was available to independently verify the source.

| Stored split | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation | 0.895531 | 0.667478 | 0.748996 | 0.543718 |
| Held-out test | 0.862717 | 0.700092 | 0.766891 | 0.548717 |

Values read directly from `evaluation-val/evaluation.json` and `evaluation-test/evaluation.json`. Previous Windows CUDA and CPU runs on two held-out images saved 10 and 13 detections per device with JSON and annotated PNGs in ignored `storage/qa-release-inference/`; existing isolated demo evidence records a 23-detection saved analysis, class/manual linking and restart reopening. These are historical checks, not a new hardware inference in this audit. Linux and a plate detector remain unverified.

## Security and QA findings

| Priority | Evidence, impact and reproduction | Recommended action and acceptance impact |
| --- | --- | --- |
| P1 | No OCR/plate-to-vehicle pipeline in `ai/src/localvision_ai` and no plate class in the existing checkpoint. Run Quick Test and inspect the identifier control: an entered value is needed. Core automatic identifier requirement fails. | Implement and verify the pipeline above. **Blocks acceptance of the original automatic identification scope.** |
| P2 | Pop!_OS target and full browser workflow have no execution evidence; see `docs/final-acceptance-checklist.md`. | Run checklist on the actual Intel machine and Windows. Blocks a cross-platform acceptance claim. |
| P2 | Real interrupted-run resume has not been executed; `docs/known-limitations.md`. | Owner-controlled compatible resume test before claiming it works end to end. Blocks that specific claim, not the basic detector demo. |
| P2 | Earlier dataset versions can lack `original-archive.zip`; dataset page now reports unavailability. | Retain source archive externally; extracted data remains available. Does not block the core demo. |
| P2 | Custom field uniqueness relies on application checks under concurrent writes (knowledge milestone report); only project identifier has a DB unique index. | Add a database-enforced value index if concurrent administrators are supported. Not a single-user academic blocker. |
| P3 | Python test reports an upstream Starlette/httpx deprecation warning. | Track dependency compatibility on the next planned update. Not an academic blocker. |

No P0 was established by this focused review; this is not a penetration test. Better Auth retains session/origin controls (`src/server/auth.ts`); engine requests use a token and constant-time comparison (`ai/src/localvision_ai/api.py`). Project-scoped lookup and trusted checkpoint validation are implemented; ZIP importer checks paths, collisions and declared sizes (`src/server/datasets/yolo.ts`, `service.ts`). `csvCell` prefixes formula-like text (`src/lib/knowledge.ts`). Uploads, filesystem access, cancellation/recovery and artifact absence have tests or historical coverage, but no exhaustive adversarial or UI test was performed here. The responsive review and tooltip coverage were representative, not comprehensive. Do not expose the local engine publicly.

## Checks in this audit

Typecheck, ESLint, production build and `prisma migrate status` passed; 7 migrations are applied in the current database. Full Vitest initially had 44 passes and one 5-second authentication timeout while build and other suites ran concurrently; a subsequent full rerun passed **45/45**. Python pytest passed **16/16**, with one upstream Starlette/httpx deprecation warning. No production DB writes were intentionally made by this audit. Historical fresh-database migration and administrator creation are documented in `final-release-readiness-report.md`.

## Publication audit

Branch `main`; no staged files. There are substantial modified and untracked source/doc files, including three required untracked migration directories. `.gitignore` excludes `.env`, local SQLite, `storage`, weights, virtual environments, `node_modules`, `.next`, archives and logs; representative `git check-ignore` checks passed. Tracked-name inspection found `.env.example` but no tracked real `.env`, SQLite, `.pt`, `.zip`, virtual environment or runtime storage. `package-lock.json`, Prisma schema and earlier migrations, Python requirements, source and docs are available. The tracked working files total approximately 2.12 MB; largest is the intentionally tracked `LocalVision_AI_User_Manual_AR.pdf` (1.17 MB), followed by `package-lock.json` (365 KB). Git object storage reports 1.36 MiB loose objects; ignored local data was not measured as publishable content. Focused pattern review is not a guarantee that every historical text or PDF contains no sensitive information.

Before publication, inspect GitHub Desktop's complete Changes list, include all intended untracked source/migrations/docs, and exclude real secrets, databases, images, datasets, weights, logs and caches. Review the tracked PDF and historical reports for private details. Do not assume ignore rules protect already tracked content. No files were staged, untracked, deleted, committed or pushed by this audit.

## Final action plan

1. Decide whether private publication is a source snapshot or a claim of completed academic scope. Clearly document the OCR gap for either.
2. For full scope, design and implement plate/identifier detection, local OCR, association, project lookup, correction and historical provenance; evaluate on licensed, held-out multi-vehicle images.
3. Run Windows owner visual acceptance and Pop!_OS CPU install, artifact transfer, inference and persistence checks in `docs/final-acceptance-checklist.md`.
4. Review changes and three untracked migration folders in GitHub Desktop; create a consistent SQLite backup before applying future migrations. Publication is the owner's separate action.

Optional later work includes broader domain demonstrations, automated identifier types such as QR/barcodes, larger scale multi-user deployment, and hardware acceleration beyond current CUDA/CPU support.
