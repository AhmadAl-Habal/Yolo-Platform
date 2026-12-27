# Phase 2 — Platform UI and UX enhancement

## Scope and review status

The route entry points, navigation, shared components and representative state-handling code were inspected. The changes below were verified with TypeScript, ESLint, production build and automated tests. This is **not a completed authenticated visual audit**: the available browser reached the administrator sign-in screen and had no authenticated session. No owner password was requested or changed. An earlier attempt to launch a separate isolated browser-preview server was rejected as blocked by policy; no restriction was bypassed. Every authenticated route, its populated/empty/loading/error/offline states, and its dialogs still require real visual acceptance.

The in-app browser displayed the sign-in accessibility tree under emulated viewport overrides of 390 × 844 and 1366 × 768 in the current theme; the desktop screenshot was clipped by the browser surface, so full layout and overflow are not established. The override was reset. Neither light/dark theme coverage nor laptop-width coverage is claimed. No before/after screenshots were saved. Read-only HTTP checks returned 200 for `/sign-in` and redirected the listed protected routes to `/sign-in` (307); this checks authentication routing only, not rendered pages.

## Route-by-route checklist

All rows below need authenticated desktop, laptop and mobile review in both themes, including the page's populated, empty, loading, error and offline states where applicable. “Source review” means code inspection, not browser interaction.

| Route or embedded area | Source review and Phase 2 outcome | Still to verify |
| --- | --- | --- |
| `/sign-in` | Existing sign-in and disabled registration inspected; browser reached sign-in. | Full layout, errors and themes; no credentials entered. |
| `/dashboard` | Real counts, recent activity and engine health inspected. Count cards now link to their corresponding pages, and system status has an actionable link. | Actual counts, offline and empty presentation. |
| `/projects` | Creation, generated slug, duplicate handling, archive/restore and list controls inspected. Shared confirmation dialog improved; prediction wording corrected. | Create, duplicate, archive and restore using safe fixtures. |
| `/projects/[id]` | Dataset/model/evaluation/prediction/knowledge cards inspected. Suggested action now allows a ready model to predict without requiring a dataset or Knowledge Base. | Populated, archived and missing-prerequisite views and links. |
| `/datasets` | Import, upload and validation paths inspected. Shows 512 MiB archive limit and preserves form values on failed submission. | Real upload progress, invalid ZIP/YAML and duplicate behavior. |
| `/datasets/[id]` and Explorer | Split statistics and validation now show unavailable for unreadable metadata rather than crashing or fabricating zero; reselecting the same split no longer leaves a permanent spinner; failed explorer request has retry. | Imported datasets, annotation pagination, retry and phase 1 viewer interactions. |
| `/classes` | Project class mapping, presentation colors, labels and counts inspected. Existing stable IDs and mappings retained. | Editing colors and labels in both themes; historical class counts with damaged metadata. |
| `/training-jobs` and embedded base-model registry | Configuration, preflight and history code inspected. Effective settings are presented in a readable grid instead of a JSON block. Existing controls and provenance remain. | Offline catalog, base model state, validation, actual progress/logs and cancellation; no training launched. |
| `/training-jobs/[id]` | Monitor, chart and job-detail entry point inspected; shared confirmation changes apply. | Live progress, logs, errors and cancellation. |
| `/models` | Trust and portable package flow inspected. Cards now identify supported classes and label metrics as validation. Validation errors remain inside the confirmation dialog; malformed legacy tags/notes no longer crash the list. | Trust validation, rename, import/export and missing artifact states with safe fixtures. |
| `/evaluation` and Compare Models | Existing validation/test cards, per-class results, history, plots, comparison and different-dataset warning inspected; no metric values altered. Existing loading/error boundaries retained. | Chart readability, modal behavior, comparisons and missing artifacts at all widths. |
| `/analysis-jobs` | Existing Prediction entry, project/model selection, upload, progress and history reviewed in source. Existing URL retained. | Single/batch prediction, progress, errors and result navigation. |
| `/quick-test` | Trusted model selection, temporary/save flow and OCR viewer entry inspected; phase 1 viewer retained. | Actual upload, no detections, save, reopen and device states. |
| `/image-sources` | Source creation/list entry inspected; added a link to source and batch management in Image Library. | Create, edit, archive and restoration with safe fixtures. |
| `/images` | Library, preview and selection code inspected. An empty selection now uses a truly disabled button instead of a keyboard-activatable disabled-looking link; action wording says Predict. | Duplicate feedback, selection, preview, export and source/batch management. |
| `/results`, `/results/[id]` | Saved results and viewer entry inspected; malformed historical job configuration no longer crashes result detail. | Saved, empty, missing artifact, selection, zoom and export. |
| `/knowledge-base` | Project scope, fields, records, class associations and CSV code inspected. CSV mapping edits now invalidate the prior preview; stale async project loads cannot replace the selected project's data. | Create/edit, duplicate/ambiguous matches, archived data, CSV, historical snapshots and errors. |
| `/settings` | The existing dynamic route only documents local configuration and links to System Status; no settings editor was invented. | Layout and configuration guidance. |
| `/system-status` | Health, database, hardware and dry-run storage diagnostics inspected; existing offline engine command retained. | Engine offline, unavailable disk and long diagnostic findings. |
| `(platform)` shared shell and boundaries | Sticky navigation retained; detail routes now highlight their owning section, mobile navigation supports Escape, and the sidebar can shrink/scroll. Added generic loading and error recovery states without exposing exception text. | Sticky behavior, focus order, clipped dialogs and overflow on real browsers. |

There is no separate base-model page in the discovered route tree; it is embedded in Training Jobs. Existing Evaluation-specific loading and error files take precedence over the shared fallback. Unknown `[section]` paths continue to return not found.

## Defects fixed

- Shared confirmation actions used the destructive button style for restore, retry and validation, reused the same dialog IDs, and lacked consistent focus management. Delete remains destructive; other actions use neutral styling. Dialogs now have unique labels, initial/return focus, Tab containment, Escape handling when idle, and visible errors.
- Model checkpoint validation swallowed API errors, causing the confirmation dialog to close as though validation had succeeded. Errors now reject the action and remain visible in the dialog.
- Dataset import used an uncontrolled form action that could reset values after a handled failure; it now handles submission without resetting entered values and enforces/displays the existing archive size limit before upload.
- Dataset Explorer could set loading on a click of its already-selected first-page split without triggering another request. That click is now a no-op; failed requests expose retry. Unknown split counts are shown as unavailable.
- Damaged or incomplete dataset metadata could throw during rendering or be shown as zero. Dataset detail parsing now uses explicit unavailable states. Historical prediction/job configuration parsing is also guarded.
- Model cards displayed metrics without identifying the split and did not expose supported classes. They now label validation metrics and show mapped classes. Trust and OCR tooltips explain their actual limits; confidence and mAP copy explicitly avoid implying guarantees or OCR accuracy.
- A CSV preview remained enabled after column mapping changed. Mapping edits now require a new preview. Switching Knowledge Base projects clears project-specific form state and invalidates older asynchronous responses; project selection is disabled during a write.
- A disabled-looking image-library prediction link could still be activated from a keyboard. It is now a disabled button until images are selected. Project and image action labels use Prediction consistently.
- Project overview incorrectly suggested dataset/Knowledge Base setup before inference even with a ready model. The next action now prioritizes Prediction or saved Results when a model is ready; dataset and knowledge workflows remain available.

## Tests and build

- Full Vitest, `npm run test -- --maxWorkers=2`: **25 files, 66 tests passed**. The first full run was concurrent with build/Python checks and timed out in one authentication test (63 passed, 1 timed out); a reduced-concurrency full rerun passed. That full run covered the new dialog, dataset, CSV preview, navigation and phase 1 viewer tests. After a further CSV in-flight race fix, four focused files passed 12 tests, including a new test that locks the file and mapping controls during preview.
- Full Python suite with local Tesseract configured: **24 passed**, with an existing Starlette/httpx deprecation warning. No long training or dataset download was started.
- `npm run typecheck`, `npm run lint`, and `npm run build`: passed.
- React/jsdom component tests cover confirmation failure/focus/Escape, dataset retry and selection, failed import value retention, CSV preview invalidation and phase 1 viewer behavior. They are not visual browser or physical-device tests.

## Remaining findings and severity

- **High — acceptance gap:** none of the authenticated page layouts, interactions, modal focus behavior, light/dark themes, laptop/mobile layouts or real upload/prediction workflows were visually checked in this pass. Owner browser review is required before calling the page-by-page visual audit complete.
- **Medium — OCR accuracy:** earlier real crops yielded unreadable or wrong text; OCR confidence is distinct from detection confidence, and automatic record matching has not been established. Review and correct manually.
- **Medium — legacy class statistics:** the Classes page still treats some unreadable historical aggregate statistics as zero; review corrupted/legacy datasets before relying on those totals. Dataset details now explicitly show unavailable where metadata cannot be read.
- **Medium — other dialogs:** the shared `ConfirmAction` is keyboard-managed, but separate dialogs and native confirmation prompts elsewhere have not all been browser-audited for focus trapping, clipping or touch.
- **Low — archive compatibility:** the owner's Esmeralda archive exceeds the existing 512 MiB web importer limit and must use its existing prepared data/import workflow. This pass did not change the limit or reimport datasets.
- **Low — testing environment:** actual Pop!_OS execution and saved-result restart/reopen were not repeated here. Earlier verification is documented in the Phase 1 and vehicle comparison reports.

## Preservation and owner checklist

No schema migration was made, so no migration backup was required. The owner's database, checkpoints, datasets and results were not intentionally modified; no training, dataset download, commit or push occurred. Automated authentication tests used isolated test data. Existing service processes and port 3000 were left alone.

1. Start services according to the existing README and open `http://localhost:3001`; sign in using your existing account.
2. Review Dashboard, Projects and Project Overview, including a ready model without a linked dataset. Test create, duplicate, archive and restore with a disposable project.
3. Review Datasets, details, Explorer, Classes, Training Jobs and base models. Test invalid archive feedback and Explorer retry; do not start a long training run.
4. Inspect Model Registry and Evaluation, especially trust errors, supported classes, validation/test separation and the different-dataset comparison warning.
5. Run a single and batch Prediction, inspect the phase 1 viewer, save/reopen a result, and check Quick Test, Image Sources and Image Library.
6. In Knowledge Base, preview a small fictional CSV, change a mapping and confirm that a new preview is required. Check project boundaries and class versus identifier matching.
7. Check Settings and System Status with the engine available and unavailable. Repeat representative routes, dialogs and long scrolling on desktop, laptop and narrow screens in both themes, with keyboard and touch where available.
