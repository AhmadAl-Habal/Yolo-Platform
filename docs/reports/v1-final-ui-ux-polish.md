# LocalVision AI V1 UI and UX review

## Decision

The implementation is ready for owner review. Visual acceptance is pending. The two Prediction routes now render one studio, and the Datasets importer has a working bilingual format guide. The rest of the pass improves the path from choosing a project to reviewing a saved result. No new package, migration, backend endpoint, engine change, retraining or weight download was needed.

## Evidence and limits

All 21 page entries below received source review, including the redirect and the settings route implemented by `[section]`. This counts the two Prediction URLs separately. API handlers are outside the page count. **Reviewed** means source inspection. **Tested** also means passing checks for the specified behavior using fixtures, rendered React components, route handlers or local files. A row does not imply a live end-to-end run of every action. All rows still need pixel-level acceptance.

Web and AI listeners were present on ports 3001 and 8000. Computer Use stopped when selecting the existing Windows Firefox window because it cannot enforce browser URL policy for this browser. No protected page or sign-in screen was visually inspected during this pass. No browser session, credential, bypass or synthetic screenshot was used as evidence. No before/after captures are available. No physical mobile, Pop!_OS or new GPU run was performed.

## Route acceptance matrix

| Page and primary purpose | Issue and implementation | Status and evidence | Remaining owner check |
|---|---|---|---|
| `/` · enter platform | Existing dashboard redirect is sufficient. Preserved the auth boundary. | Reviewed · server redirect | Follow both signed-in and signed-out landings. |
| `/sign-in` · start session | Language and theme were hard to change before entry. Exposed display controls, associated errors with fields and handled interrupted requests. | Reviewed · form source, separate isolated auth tests | Check credentials, keyboard focus, validation feedback and interrupted requests. |
| `/dashboard` · find next action | Summaries lacked a clear path forward. Create project and contextual dataset or Prediction shortcuts sit with existing counts. | Reviewed · dashboard queries, links and empty states | Compare an empty workspace and a populated one. |
| `/projects` · create or select | Form density and equal-weight links competed with names. Adjusted responsive form, cards and next steps. | Tested · project manager language, validation and project journey | Inspect long names and duplicate slug feedback. |
| `/projects/[id]` · manage a project | Hard to get back or test a particular model. Added return navigation, scoped shortcuts, editor cancel and save feedback, dependency guidance. | Tested · project editor, scope, optional links and error fixtures | Try a cancelled edit and inspect archived project restrictions. |
| `/datasets` · import a version | Empty adjacent space and unclear archive requirements. Added the guide below, a busy guard, create-project path and link to imported data. | Tested · real ZIP parsing, multipart importer and temporary SQLite, localized copy and failure states | Check reflow, native clipboard permission and ZIP picker. |
| `/datasets/[id]` · explore labels | Split statistics, mappings and next steps competed. Grouped split summaries, bounded mapping list, versions link and training shortcut for ready data. | Tested · imported explorer boxes and shared viewer, detail shell reviewed | Check split filters, pagination and colored ground truth on a large dataset. |
| `/classes` · maintain class colors | Dense layout and stale saved feedback. Adjusted grid and clear success when editing again. | Tested · class color utilities, form source reviewed | Check contrast after a color change and reload. |
| `/training-jobs` · configure training and inspect history | Missing prerequisites could be hard to locate. Connected start to its blocking reason and next step, improved history wrapping and anchor targets. | Tested · preset and device choices, explicit weights action, preflight failure and retry, inline logs | Inspect without launching training. Confirm architecture targeting and preserved form values. |
| `/training-jobs/[id]` · monitor an experiment | Unavailable telemetry crowded details. Suppressed absent live cards, retained real zeroes, added history and model-specific Prediction paths. | Tested · recorded epochs, elapsed time, configuration, curves, original plot switch and collapsed log | Open one completed and one interrupted run, verify links and scroll. |
| `/models` · choose a trusted checkpoint | Model-specific link could lose the target. Match the linked model within its project, allow clearing selection, prioritize Prediction, Quick Test, Evaluation and fine-tuning above management. | Tested · readiness, registry rendering, model links and export feedback | Check ready and unverified actions and return to list. |
| `/evaluation` · inspect measurements and compare | Keyboard tab focus, table sort affordances and narrow displays needed work. Added direction-aware arrows, Home/End, Escape on selector, sort semantics and locally scrollable detail. | Tested · Arabic tab focus, chart keyboard and pointer readouts, CSV values, unavailable and one-epoch cases | Expand plots, compare two runs and verify separate validation and test labels. |
| `/analysis-jobs` · automatically save a prediction | Quick Test was buried. Default Prediction Job with prominent mode switch, shared context, pending counts, separate optional library, status, cancel and job history. | Tested · component payloads, disabled reasons, polling and isolated upload reuse | Use native picker, live engine and saved job link. |
| `/quick-test` · review one image | Separate controls duplicated device and model selection. Same studio starts in Quick Test with model context, review indicator, replacement confirmation and explicit save. | Tested · model-only bookmarks, conflicting context, save link, history traversal and unavailable job recovery | Test a live single image and reopen a saved review. |
| `/images` · select library images | Preview lacked neighboring navigation. Added modal browsing on current filtered page, selected styling, grid/list state and the existing 100-item handoff limit. | Tested · hidden source filters, selection and scoped upload controls. Modal source reviewed. | Test focus return, search, paging and selection handoff. |
| `/image-sources` · organize optional origins | Association with images was unclear. Exposed project, related count, archive status and return to library within the preference gate. | Tested · localized counts, disabled route, visibility and source edit errors | Toggle in Settings and follow a bookmark. |
| `/knowledge-base` · manage project records | Project and actions could get lost in crowded controls. Improved section grouping and wrapping, project context and no-project route. | Tested · source gating, fictional CSV, manual linking and historical snapshots | Inspect custom fields, class associations and record links with opt-in enabled. |
| `/results` · find saved work | Management actions competed with viewing. Improved scoped resets, filters, counts, card wrapping and emphasis on opening a result. | Tested · localized counts, empty states and model/class names | Filter, sort and reopen a result after reload. |
| `/results/[id]` · inspect historical output | Weak return path, mixed identifiers and viewer navigation. Scoped return, safe error presentation, bidi isolation and shared viewer improvements. | Tested · component overlays, OCR retry without KB, linked records and isolated snapshot reopen | Inspect actual image, pan, filters, OCR and export. |
| `/settings` · control optional UI | Display options were separated from preferences. Added language and theme controls together with the four existing switches and status link. Unknown sections still return not found. | Tested · English and Arabic preferences, first render, remount, storage denial and cross-tab changes | Reload in both themes and check menu updates. |
| `/system-status` · diagnose local services | Versions competed with actionable information. Collapsed software detail, LTR commands, optional diagnostics retained. | Tested · status consistency, storage usage and diagnostics fixtures | Inspect offline recovery guidance and an enabled scan. |

## One Prediction Studio

Both routes share `src/components/prediction-page.tsx`, `prediction-modes.tsx` and `ai-studio.tsx`. The old text link in the form is gone. Two descriptive buttons have pressed state, keyboard activation, associated panels and a visible selection cue. Only the active panel participates in layout and tab order. The job button shows pending image count and Quick Test indicates an unsaved review.

- `/analysis-jobs` opens Prediction Job. `/quick-test` opens Quick Test. The explicit `mode=job` or `mode=quick` query can override the route default. Registry, project, history, library and training links keep their existing project, model, duplicate or image parameters where applicable. A model-only link resolves its own active project. A rejected or mismatched model is never silently replaced with another checkpoint.
- The project, model, supported classes, readiness, OCR setup and device are shared. Changes to project that would clear library selections require confirmation. Quick Test uses its own single image. Both drafts and polling remain mounted during in-page mode changes. Back and Forward select the visible panel. A mode change sends no start or cancel request. Files and unsaved reviews live in the mounted page, with no promise of restoring unsaved drafts after a hard reload or leaving the studio.
- A batch includes new files automatically. Library images are opt-in. The upload and job are separate operations. A live card uses indeterminate progress where exact progress is unavailable. The history retains its filters, details and log actions. Quick Test still uses its own APIs and explicitly saves reviewed output. Replacing an unsaved result requires confirmation. An explicit missing-job response stops polling and releases the shared controls. An interrupted connection alone does not discard the job.
- The browser simulation asserted the submitted model and exact eleven image IDs, one batch POST, a single engine-status request, no cancellation, CPU retention, one Quick Test upload, an unsaved review through Back/Forward and the saved-result link. A separate ten-file-only case and pending-upload double click were covered. The tests use a simulated file transfer, mocked HTTP, model readiness and Quick Test output. The viewer has separate overlay tests. Native file selection and live engine inference remain pending. The historical disabled-button cause was not reproduced.

## Dataset Format Guide

The import form and guide share a desktop row. On narrow screens the guide follows the form. English and Arabic use the same LTR examples. Toggling the optional held-out test removes its directory and YAML line together. **Copy data.yaml** copies the current content exactly, with success feedback and manual copy guidance if blocked.

```text
dataset.zip
├── data.yaml
├── train/
│   ├── images/
│   └── labels/
├── valid/
│   ├── images/
│   └── labels/
└── test/
    ├── images/
    └── labels/
```

```yaml
train: train/images
val: valid/images
test: test/images
nc: 2
names:
  0: vehicle
  1: license-plate
```

Within one split, `images/image_01.jpg` pairs with `labels/image_01.txt`. The example `0 0.50 0.45 0.70 0.60` means zero-based vehicle class, center X and Y, then width and height. X and width are relative to image width, Y and height to image height. Missing labels count as background. Use distinct images across splits. The guide reports the existing limits of 512 MiB compressed, 2 GiB extracted, 64 MiB per file and 20,000 files. Other accepted structures remain supported. Wrapper folders and supported alternate layouts remain valid.

`tests/portable-dataset.test.ts` builds both ZIP variants from the actual UI constants and distinct tiny JPEG fixtures. The real TypeScript validator and multipart route returned 201 and READY in temporary storage and SQLite, with the original YAML preserved and a readable explorer box. Authentication and project selection were fixtures. A separate local check passed the exact YAML, labels and JPEGs to Python `localvision_ai.datasets.load_dataset`. Both returned the two ordered classes and one image and one annotation per included split. No training was started.

## Shared interactions and preservation

- The shell uses a skip link, consistent active navigation for both Prediction URLs, a bounded workspace, clearer mobile focus behavior and responsive groups. Shared button, input, focus, table, tooltip, dialog, long-text, touch and reduced-motion rules use the existing theme tokens. Display controls and new text use the central locale provider. User names, class labels, model names, file names and identifiers stay unchanged.
- The file control explains invalid and duplicate files, preserves a valid single selection after invalid or multiple drops, returns required-field focus to Browse, respects busy fieldsets and uses a modal for larger previews. Feedback follows language changes.
- Annotation geometry stays in an explicit LTR canvas. The image and SVG share their transform. Thumbnail scrolling is limited to its strip. Expansion moves focus inside, supports Escape and restores the trigger. The inspector and filenames wrap separately from the image navigation. Tests simulated **canvas** widths of 360, 390, 768, 1024 and 1440 px in English or Arabic. They checked zoom transform change, original SVG view box and box coordinates, RTL/LTR next-image keys, expanded focus and Escape. They do not measure physical viewport layout or CSS contrast.
- No inference thresholds, matching rules, model trust rules, historical OCR, stored coordinates, measured metrics, original plots or raw logs changed. The saved result uses stored predictions and linked snapshots. Existing model references use registry display names when no historical name was stored. The page cannot reconstruct old names from a missing snapshot.
- The four optional features are off by default on a fresh browser origin. Tests cover independent toggles, hidden direct routes, remount, sources and hidden filters, diagnostics, original plot visibility and knowledge links. They leave server authorization intact. Standalone OCR is independent of Knowledge Base Integration. Regression tests exercised actual local Tesseract on a generated fictional ABC1234 plate with fixture boxes, plus stored prior predictions and isolated records. These checks do not establish new live YOLO performance, OCR accuracy or reliable identification.

## Verification record

| Check | Outcome |
|---|---|
| `npm.cmd run typecheck` | Pass, TypeScript no emit |
| `npm.cmd run lint` | Pass, ESLint with no errors or warnings |
| Focused Vitest | Viewer and Evaluation keyboard checks passed 8/8. Six-file retest passed 27/27 after fixture corrections. Subsequent final suite includes the added missing-job test. |
| `npx.cmd vitest run --maxWorkers=2` | Pass, **239/239 tests in 70 files**, 78.94 s, standalone with the original timeout |
| Python dataset loader | Passed both guide variants with isolated temporary files |
| `npm.cmd run build` | Pass, Next.js 16.5.1 production build including both Prediction routes |
| Native browser and visual comparison | Pending on every page for the Windows browser policy limitation above |

Early checks caught a JSX delimiter, a navigation lint issue and a test that assumed a real browser FileList in JSDOM. The first broad run also found five failures in three fixture files. The source-count fixture lacked its Prisma count, the editor test had not enabled Image Sources and the two preflight cases supplied preflight responses to the separate engine status call. These now exercise the actual UI prerequisites and also check enabled state, hidden source controls and translated related counts. An ESLint finding in the new viewer test was corrected. No application guard or assertion was relaxed.

A subsequent full run concurrent with lint and typecheck passed 238/239. `tests/auth-isolation.test.ts` crossed its 5 s timeout during password/session checks. It passed on its own with the original timeout and passed again in the final standalone full suite. This suggests load sensitivity. No auth defect was established and no timeout settings were changed.

The local run used the existing optional hardware, vehicle review, demo, two training CSVs, phase 3 and consensus prediction fixtures and configured Tesseract. These ignored inputs are private and are not shipped in Git. Tests using stored outputs replay earlier measurements. Component fixtures do not issue real prediction, download or training jobs. Check logs on this workstation under ignored `storage/qa-02/owner-v1*.log`.

## Owner acceptance

Use the existing services if they are running. Otherwise, from the configured Windows checkout in PowerShell, run the following.

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run start:local
```

On a configured Pop!_OS checkout run `npm run start:local` from the repository root. Open the URL reported by the launcher. This Windows workspace uses [localhost port 3001](http://localhost:3001/sign-in). A fresh configuration defaults to port 3000. Keep the Better Auth origin consistent with the web port. No reset, dependency installation or migration is required for this UI pass.

1. Sign in. Check navigation and switch English/Arabic, then light/dark. Reload and confirm the choices are independent. Check 360, 390, 768, 1024 and 1440 px, with long names. Inspect sidebar or menu, focus rings, wrapping, dialogs, charts and tables. Only deliberately scrollable regions should pan horizontally.
2. Open Projects and choose an existing active project. Cancel an edit and verify the summary. In Datasets toggle the test split and copy the YAML. If testing import, use a disposable project and distinct images. Open the ready version, check split counts, colors, labels and classes.
3. In Training Jobs choose a dataset and adjust a preset. Check the detected device, architecture availability and blockers without installing or starting anything. Open inline logs and a completed job. Check recorded epochs, collapsed worker log, plot preference, CSV and fine-tune target.
4. Go to Model Registry, open Evaluation and compare two compatible models. Check unavailable metrics and distinct validation and held-out results. Open a Quick Test shortcut from the model and from training details and verify the selected project and model. Start Prediction shortcuts should select Prediction Job.
5. Open general Prediction, choose a validated model and add ten distinct new images without selecting them again. Inspect a preview and remove and re-add one file. Select a device. Switch to Quick Test, choose one image and run it. Inspect the overlay. Return to Prediction Job via the mode control and browser history. All ten files should remain. Go forward and save the reviewed Quick Test. Reopen it from Results.
6. In a test project, run the ten-image batch once and confirm the count and automatic save. Repeat with one explicitly selected, distinct library image and expect eleven. Look for separate upload and inference status and only one job per submission. Check cancellation only with a disposable job. Inspect a failed or empty result if available.
7. Open Results. Check thumbnails, next/previous in both directions, wheel zoom, drag, actual size, fit, opacity, selected crop, expanded focus and Escape. Confirm boxes align on a real image. Retry OCR on a suitable detection with Knowledge Base Integration off. Enable integration and review a fictional link separately from the recognition score. Save and reopen the snapshot.
8. In Settings turn Knowledge Base Integration, Enable Storage Diagnostics, Show Original Training Artifacts and Enable Image Sources on and off individually. Reload, follow disabled bookmarks and inspect System Status, Training, Evaluation and Images. Confirm no hidden source filter affects library uploads. Restore your original preferences.

## Publication review

The working tree has 91 modified tracked files, 25 untracked files and zero staged paths, including earlier owner work. No tracked file was ignored. The package manifest and lockfile dependency lists match. The environment example, Prisma schema and seven migration SQL files are already tracked. No new migration or dependency is required. A path and credential-pattern review of tracked and non-ignored new files found no private runtime files or actual environment secret matches. Credential-like test literals were fixtures. The existing Arabic PDF manual and favicon were the only binary files detected. The manual was the only file over 1 MiB. Ignore probes covered the real environment file, SQLite, storage images, QA logs, weights and the virtual environment. The review covered the working tree only.

In GitHub Desktop select the existing checkout. Review Changes, including previously uncommitted work, and inspect all new files. This pass adds `src/components/dataset-format-guide.tsx`, `src/lib/dataset-guide.ts`, `src/components/prediction-page.tsx`, `src/components/prediction-modes.tsx`, `tests/prediction-studio.test.tsx` and this report. Include changes to shared controls, locale dictionaries, both page entries and existing tests. Include earlier pending source, scripts, tests and documentation with their dependent changes. Keep private runtime data out of the selection. Complete manual review before making your own publication decision. No staging, commit or push was performed.
