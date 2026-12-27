# LocalVision AI platform improvement roadmap

## Automatic identifier workflow — in progress

Quick Test and batch jobs now accept class settings saved per model; the worker produces OCR and geometric association observations, and the Knowledge Base path performs project-scoped candidate lookup and snapshots. Real Tesseract was verified on a fictional image with fixture boxes, and isolated SQLite tests cover lookup, correction and reopening. A verified vehicle-and-plate detector and full real-image/browser acceptance are still needed. See the [progress report](reports/automatic-identifier-workflow-report.md).

## Milestone 8 — final QA and release readiness

Final Windows stabilization is complete and the release candidate is **ready for owner acceptance**, not yet approved for publication. The [release report](reports/final-release-readiness-report.md) records the full automated suite, isolated fresh migrations, real CPU/CUDA inference, security fixes, focused visual review and Git audit. The [manual checklist](final-acceptance-checklist.md) and [known limitations](known-limitations.md) identify the remaining Windows browser and Pop!_OS Intel CPU checks. No additional model training or Git publication occurred.

- [x] P1 ZIP import extraction safety and meaningful P2/P3 UI findings fixed.
- [x] TypeScript, lint, 45 Vitest tests, 16 Python tests, production build and fresh seven-migration database passed.
- [x] Existing 50-epoch checkpoint produced real Windows CPU and CUDA predictions on two held-out images.
- [ ] Owner accepts the complete Windows browser workflow and actual Pop!_OS CPU operation.
- [ ] Owner authorizes v1.0.0 versioning, commit, tag and private publication.

This roadmap starts from the working Next.js, Better Auth, Prisma/SQLite, and FastAPI platform. The real Construction PPE dataset, 50-epoch YOLO11n model, later dashboard training records, inference results, and evaluation artifacts remain authoritative. The Evaluation analytics redesign and persisted training job names are already complete. The Interactive Vision Studio implementation and API verification are recorded in [the milestone report](reports/interactive-vision-studio-report.md); owner visual acceptance remains open.

## Delivery rule

Complete one phase at a time and obtain manual owner acceptance before starting the next. Preserve local databases, administrator accounts, model weights, datasets, and results. Do not retrain existing models, download datasets or Python dependencies, weaken authentication, or invent metrics or resource data. Use backward-compatible migrations when needed. Run focused tests plus TypeScript and ESLint once at the end of each implementation phase; leave lengthy browser review to the owner.

## Phase 1 — Existing UI, content, and user experience (implemented; owner review pending)

**Goal:** Give every current page a consistent, accessible AI analytics interface without changing the stack or adding new business workflows.

**Dependencies:** Existing pages, authenticated routes, stored model/job data, and saved evaluation artifacts. No migration is expected for presentation changes; the earlier additive `Job.name` migration remains the prerequisite for training names.

**Acceptance criteria:**

- Shared page headers, cards, buttons, status indicators, form fields, empty states, and feedback use consistent spacing, hierarchy, color, focus, hover, disabled, and light/dark behavior across desktop and narrow screens.
- Primary, secondary, outline, destructive, and icon actions are distinguishable. Asynchronous actions show a busy state and block duplicate submissions. Destructive actions ask for confirmation.
- Dataset, image, and model uploads share drag/drop and browse selection with format guidance, names, sizes, counts, image previews, removal before submission, and real upload progress where measurable. Validation and server processing appear as stages without invented percentages. Failures and duplicate/invalid files receive actionable feedback.
- Human names are primary. Dates, durations, file sizes, percentages, and dimensions are formatted consistently. IDs, hashes, paths, and generated filenames are secondary technical details. Missing values say they are unavailable.
- A central terminology dictionary and accessible reusable tooltip explain the listed dataset, training, evaluation, and inference terms, including value tradeoffs and explicitly labeled starting recommendations where applicable.
- Dashboard, Projects, Datasets, Classes, Training Jobs, Model Registry, Evaluation, Image Sources, Image Library, Analysis Jobs, Results, Knowledge Base, Settings, System Status, and Sign-in use the shared design while preserving their existing actions.

**Completion checklist:**

- [x] Shared design/action/status components and responsive shell are applied.
- [x] Upload workflows and staged feedback are applied.
- [x] Terminology tooltips cover the specified terms and appear at relevant controls/metrics.
- [x] Page-by-page content and action audit is complete.
- [x] Focused tests and TypeScript pass succeed; ESLint passes after the preview effect correction.
- [ ] Owner accepts the visual and interaction checklist.

Phase 1 implementation includes a mobile navigation menu; shared page headers, badges, empty states, buttons, and action confirmation; dataset, image, and model artifact dropzones; real upload byte progress followed by server-processing stages; and feedback for invalid or duplicate image files. Existing Training Job names, model names, and Evaluation visuals remain the source of truth. Project creation now generates valid identifiers, including for Arabic names, and reports field-level errors without clearing entries. The raw model import form creates a registered record; it does not validate a checkpoint or class mapping. Phase 3 removes the Image Library's earlier 200-record cap and adds paginated gallery controls.

Phase 1 refinement adds saved project class colors, styled accessible tooltips, larger preview modals, and distinct registered/validated/inference-ready model states. Run `npx tsx scripts/backfill-class-colors.ts` once for legacy duplicate class colors; it makes a consistent SQLite backup before updating only color values. Existing raster annotations remain unchanged.

## Phase 2 — Interactive image and annotation viewer (implemented; visual acceptance pending)

**Goal:** Build one reusable viewer for dataset previews and analysis results; use an appropriate subset in Image Library.

**Dependencies:** Phase 1 shared controls and owner acceptance; existing protected image routes, immutable dataset labels, and saved prediction coordinates. No new model or training run is required.

**Acceptance criteria:** A large responsive image surface supports expanded/fullscreen view, zoom, pan, fit/reset, original/annotated modes, accurate scaled boxes, controls for boxes/labels/confidence, class colors and legend, class/confidence filters, thumbnail gallery and keyboard navigation. A searchable sortable detection table and image overlays select and highlight each other; the selected object has a crop preview and image metadata/duration. Ground truth, predictions, and any later user edits are labeled distinctly. Viewing leaves source images, predictions, labels, and exports unchanged.

**Quick Test Model:** Select a registered, usable model, upload one image, run real inference, and show interactive detections directly. The quick path must validate that the checkpoint is usable and report when it is only registered. It should save or clearly identify the resulting data without requiring the user to create an image batch and analysis job manually.

**Completion checklist:**

- [x] Coordinate scaling, overlap selection, class/confidence filtering and path inputs have focused tests.
- [x] Shared viewer is used in Dataset and Results; Image Library has a preview subset.
- [x] Quick Test Model ran two isolated HTTP CPU inferences from an existing trusted checkpoint, with real held-out images and no manual batch/job setup.
- [ ] Keyboard and responsive behavior pass owner acceptance.
- [x] Existing raster artifact access and saved Results rendering passed API verification; JSON/CSV export controls remain present.

Quick Test uses the existing FastAPI inference endpoint. It creates a temporary analysis job and image only when needed; successful results are retained only after an explicit save. Unsaved terminal jobs older than 24 hours are eligible for cleanup on the next Quick Test request. On Windows, an engine worker can briefly hold its log open after publishing completion; cleanup now keeps the record and retries instead of deleting it. This retry behavior and visual viewer behavior still need owner acceptance. No database migration, new Python dependency, or retraining was required.

## Phase 3 — Existing platform management (implemented; owner visual acceptance pending)

**Goal:** Complete appropriate management operations for existing entities without compromising history.

**Dependencies:** Phase 2 acceptance; dependency and artifact inventory for each delete/archive action.

**Acceptance criteria:** Appropriate create/view/edit/archive/delete, search/filter/sort/pagination, project/dataset/model/image batch/source management, and training/analysis history. Destructive actions show dependency checks and clear confirmation. Historical training and evaluation integrity, artifact checksums, and authorized access remain intact. Do not add operations that do not make sense for an entity.

**Completion checklist:**

- [x] Entity operation matrix and dependency checks are documented in the [management report](reports/complete-platform-management-report.md).
- [x] Management UI and APIs are implemented with an additive migration and a verified pre-migration SQLite backup.
- [x] Focused tests and isolated authenticated API checks pass, including package import and real CPU inference.
- [ ] Owner accepts workflows and data preservation.

Projects, datasets and versions, classes, models, image sources and batches, images, jobs, and results now have the appropriate edit, archive, search, filter and history controls. Model packages move trusted weights, mappings and available evaluations without a dataset; import remains unverified until an administrator explicitly checks the source SHA-256 and loads the checkpoint through the AI engine. The System Status cleanup preview is read-only. Destructive actions reject populated projects, referenced datasets, active jobs and historically referenced images/models. Some earlier dataset ZIP uploads cannot be downloaded byte-for-byte because the old importer did not retain them; new imports do.

The owner still needs visual and workflow acceptance on Windows and Pop!_OS. The previous isolated Windows cleanup directory and one new platform-verification directory remain after worker-log locks; an automatic policy rejected a later removal request. Their paths and the acceptance steps are in the management report. No Git commit or push was made.

## Phase 4 — Base Model Registry and Advanced Training Studio (implemented; owner acceptance pending)

**Goal:** Manage pretrained base weights separately from trained project models, support training initialization and configuration presets, and improve experiment monitoring. Preserve the current trusted-model and dataset contracts.

**Dependencies:** Existing trusted-model and dataset contracts, installed Ultralytics 8.3.253, official YOLO11 documentation and v8.3.0 release assets. The source and license review is in the [completion report](reports/advanced-training-studio-report.md). No new large weights were downloaded; the existing local YOLO11n file was identified by its recorded checksum.

**Completion checklist:**

- [x] Fixed official YOLO11n/s/m/l/x catalog, explicit install/progress/cancel/retry, checksum and size validation, and safe managed removal are implemented.
- [x] New training uses Balanced Training and official weights. One Start training action checks prerequisites and creates the job. Dedicated fine-tune, resume and duplicate paths remain. Scratch and advanced configuration remain available through the API.
- [x] Training and Evaluation use shared recorded-epoch charts, metric definitions and authenticated downloads of the original CSV. Prediction and Quick Test use visible device selection, common inference thresholds and model-specific OCR class checkboxes. See [owner acceptance](reports/owner-acceptance-refinement-report.md).
- [ ] Confirm the simplified forms, OCR persistence, upload, viewer and chart interactions in an authenticated desktop and mobile browser.
- [x] Existing Forklift and Construction PPE dataset preflights, one real isolated CUDA epoch, checkpoint validation, held-out test evaluation, Python/TypeScript tests, lint, typecheck and production build passed.
- [ ] Owner accepts the Windows browser workflow, download controls, longer training and real interrupted-run resume. Pop!_OS CPU operation remains untested on its target hardware.

## Phase 5 — Generic knowledge base and detection linking (implemented; owner visual acceptance pending)

**Goal:** Enrich detections from project-specific records without implying unsupported identification.

**Dependencies:** Existing knowledge records and Phase 2 detection detail UI.

**Acceptance criteria:** Class-based links map a predicted class to structured knowledge. Manual identifier entry and direct record linking use explicit match states and preserve saved snapshots. Configurable project fields have validation and CSV import/export. Detection details distinguish model predictions from database matches. Individual identity is never claimed from class detection alone. Automated OCR, QR and barcode extraction remain a separate future extension requiring owner approval.

**Completion checklist:**

- [x] Class and manual identifier linking rules are documented and tested.
- [x] Field management, record workflows, validation, and CSV preview/import/export are implemented.
- [x] Match states and saved snapshot evidence appear in detection details.
- [ ] Owner accepts accuracy and generic-domain behavior.

The [completion report](reports/knowledge-base-and-detection-linking-report.md) records the additive migrations, verified isolated real inference and remaining visual and Linux acceptance. Quick Test retains manual links only after Save to Results; historical predictions are not rewritten. Existing saved results without a knowledge snapshot display a current lookup until explicitly refreshed. No OCR dependency, model retraining or demo data was added to the owner's project.

## Phase 6 — Second demonstration project (after Phase 5 approval)

**Goal:** Demonstrate database enrichment in a second real domain while preserving Construction PPE.

**Dependencies:** Phase 5 acceptance and explicit owner approval of a real annotated dataset, license, and transfer/training plan.

**Acceptance criteria:** The selected product, equipment, plant, or vehicle dataset has verified licensing and usable train/validation/test splits. Reuse existing import, training, evaluation, inference, and knowledge-linking pipelines. Report actual measured results without guaranteeing a target. Do not download or train during earlier phases.

**Completion checklist:**

- [ ] Owner approves dataset and license.
- [ ] Dataset and class mappings are imported and validated.
- [ ] Separate experiment and evaluations are recorded.
- [ ] Enriched detection demo passes owner acceptance.

## Milestone 7 — End-to-end academic demo (implemented; owner acceptance pending)

The optional `npm run demo:setup` workflow previews the verified Construction PPE baseline and `-- --apply` creates a separate, idempotent academic project. It shares the existing imported dataset and evaluation run, registers a trusted checkpoint, and adds class associations, clearly illustrative Knowledge Base records, a fictional manual identifier, and two held-out images. Project details now guide the next action from actual dataset, model, Knowledge Base, and result state. The [academic demo guide](academic-demo-guide.md) covers 5/10/20-minute sequences and transfer to Pop!_OS without retraining. The [completion report](reports/complete-demo-experience-report.md) separates automated verification from owner visual and Linux acceptance.

- [x] Verified baseline artifacts and completed run metadata, dataset class order, held-out evaluations, and sample image provenance.
- [x] Added explicit isolated demo setup, contextual project overview/navigation, and Knowledge Base-aware project deletion guard.
- [ ] Owner accepts visual workflow, optional setup in the desired local database, and operation on the actual Pop!_OS workstation.

## Future milestone · People, Vehicles and License Plates

The current Vehicle Registry template stores one fictional or authorized registration per project record. Detection links retain reviewed snapshots. Before building dedicated pages, evaluate how to represent separate people, vehicles and registrations with project-scoped keys, time-bounded plate assignments, ownership history, shared vehicles and an auditable correction history. Define authorization, retention, export and redaction for personal fields first.

Plan an opt-in mapping from existing custom fields. Preview collisions and transfers, preserve historical detection snapshots, test rollback on a verified backup and keep generic projects usable. Link the eventual detail pages to image and detection history. Never infer identity or ownership from a detector class or an OCR score.

## Existing work reconciled

- The Evaluation page already separates validation and held-out test data, charts real history, compares models, and provides a readable model selector. Phase 1 aligns its controls, tooltips, and feedback with the shared design.
- Training job names already use an additive nullable column, are required for new jobs, and name new registered checkpoints. Legacy jobs and models have date-labeled fallbacks; model renaming is available.
- FastAPI jobs, cancellation, stored artifacts, dataset import/preview, inference, and protected file routes already work. Phase 1 changes their user-facing controls and feedback, not execution behavior.
- Phase 3 extends management without changing immutable class indices or the trained-model trust boundary. Phase 4 adds a separate official base-weight cache and experiment provenance. Phase 5 adds generic Knowledge Base records and manual detection linking; a second demonstration dataset remains deferred.
