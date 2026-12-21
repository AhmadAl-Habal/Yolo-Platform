# LocalVision AI platform improvement roadmap

This roadmap starts from the working Next.js, Better Auth, Prisma/SQLite, and FastAPI platform. The real Construction PPE dataset, 50-epoch YOLO11n model, later dashboard training records, inference results, and evaluation artifacts remain authoritative. The Evaluation analytics redesign and persisted training job names are already complete; Phase 1 reconciles their presentation with the rest of the application.

## Delivery rule

Complete one phase at a time and obtain manual owner acceptance before starting the next. Preserve local databases, administrator accounts, model weights, datasets, and results. Do not retrain existing models, download datasets or Python dependencies, weaken authentication, or invent metrics or resource data. Use backward-compatible migrations when needed. Run focused tests plus TypeScript and ESLint once at the end of each implementation phase; leave lengthy browser review to the owner.

## Phase 1 — Existing UI, content, and user experience (current)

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

Phase 1 implementation includes a mobile navigation menu; shared page headers, badges, empty states, buttons, and action confirmation; dataset, image, and model artifact dropzones; real upload byte progress followed by server-processing stages; and feedback for invalid or duplicate image files. Existing Training Job names, model names, and Evaluation visuals remain the source of truth. The model import form creates a registered record; it does not validate a checkpoint or class mapping. The Image Library displays the 50 newest records, while broader search and management belong to Phase 3. Interactive image exploration remains Phase 2.

Phase 1 refinement adds saved project class colors, styled accessible tooltips, larger preview modals, and distinct registered/validated/inference-ready model states. Run `npx tsx scripts/backfill-class-colors.ts` once for legacy duplicate class colors; it makes a consistent SQLite backup before updating only color values. Existing raster annotations remain unchanged. The Phase 2 viewer still owns zoom, pan, interactive detection selection, and full annotation controls.

## Phase 2 — Interactive image and annotation viewer (after Phase 1 approval)

**Goal:** Build one reusable viewer for dataset previews and analysis results; use an appropriate subset in Image Library.

**Dependencies:** Phase 1 shared controls and owner acceptance; existing protected image routes, immutable dataset labels, and saved prediction coordinates. No new model or training run is required.

**Acceptance criteria:** A large responsive image surface supports expanded/fullscreen view, zoom, pan, fit/reset, original/annotated modes, accurate scaled boxes, controls for boxes/labels/confidence, class colors and legend, class/confidence filters, thumbnail gallery and keyboard navigation. A searchable sortable detection table and image overlays select and highlight each other; the selected object has a crop preview and image metadata/duration. Ground truth, predictions, and any later user edits are labeled distinctly. Viewing leaves source images, predictions, labels, and exports unchanged.

**Quick Test Model:** Select a registered, usable model, upload one image, run real inference, and show interactive detections directly. The quick path must validate that the checkpoint is usable and report when it is only registered. It should save or clearly identify the resulting data without requiring the user to create an image batch and analysis job manually.

**Completion checklist:**

- [ ] Coordinate scaling and overlay interactions have focused tests.
- [ ] Shared viewer is used in Dataset and Results; Image Library has suitable subset.
- [ ] Quick Test Model runs a real single-image inference from a usable model without manual batch or job setup.
- [ ] Keyboard and responsive behavior pass owner acceptance.
- [ ] Existing artifact downloads and exports still work.

## Phase 3 — Existing platform management (after Phase 2 approval)

**Goal:** Complete appropriate management operations for existing entities without compromising history.

**Dependencies:** Phase 2 acceptance; dependency and artifact inventory for each delete/archive action.

**Acceptance criteria:** Appropriate create/view/edit/archive/delete, search/filter/sort/pagination, project/dataset/model/image batch/source management, and training/analysis history. Destructive actions show dependency checks and clear confirmation. Historical training and evaluation integrity, artifact checksums, and authorized access remain intact. Do not add operations that do not make sense for an entity.

**Completion checklist:**

- [ ] Entity operation matrix and dependency checks are documented.
- [ ] Management UI and APIs are implemented with backward-compatible migrations where necessary.
- [ ] Focused authorization, deletion, and persistence tests pass.
- [ ] Owner accepts workflows and data preservation.

## Phase 4 — Generic knowledge base and detection linking (after Phase 3 approval)

**Goal:** Enrich detections from project-specific records without implying unsupported identification.

**Dependencies:** Phase 3 knowledge-record management and Phase 2 detection detail UI.

**Acceptance criteria:** Class-based links map a predicted class to structured knowledge. Identifier-based links require separately supported OCR/QR/barcode/serial extraction and explicit matching rules. Configurable project fields have validation and CSV import/export. Detection details distinguish matched, unmatched, and ambiguous records. Individual identity is never claimed from class detection alone. OCR or another model requires separate owner approval.

**Completion checklist:**

- [ ] Class and identifier linking rules are documented and testable.
- [ ] Field management, validation, and CSV workflows are implemented.
- [ ] Match states and evidence appear in detection details.
- [ ] Owner accepts accuracy and generic-domain behavior.

## Phase 5 — Second demonstration project (after Phase 4 approval)

**Goal:** Demonstrate database enrichment in a second real domain while preserving Construction PPE.

**Dependencies:** Phase 4 acceptance and explicit owner approval of a real annotated dataset, license, and transfer/training plan.

**Acceptance criteria:** The selected product, equipment, plant, or vehicle dataset has verified licensing and usable train/validation/test splits. Reuse existing import, training, evaluation, inference, and knowledge-linking pipelines. Report actual measured results without guaranteeing a target. Do not download or train during earlier phases.

**Completion checklist:**

- [ ] Owner approves dataset and license.
- [ ] Dataset and class mappings are imported and validated.
- [ ] Separate experiment and evaluations are recorded.
- [ ] Enriched detection demo passes owner acceptance.

## Existing work reconciled

- The Evaluation page already separates validation and held-out test data, charts real history, compares models, and provides a readable model selector. Phase 1 aligns its controls, tooltips, and feedback with the shared design.
- Training job names already use an additive nullable column, are required for new jobs, and name new registered checkpoints. Legacy jobs and models have date-labeled fallbacks; model renaming is available.
- FastAPI jobs, cancellation, stored artifacts, dataset import/preview, inference, and protected file routes already work. Phase 1 changes their user-facing controls and feedback, not execution behavior.
- Create-oriented management remains intentionally limited. Phase 3 owns edit/delete/pagination and dependency-safe management beyond the existing project archive and model rename actions.
