# LocalVision AI V1 final owner corrections

## Acceptance decision

All six requests are implemented. The final gate is an owner check in an authenticated browser. No new database migration, dependency, model download, training, AI engine change or public registration change was needed.

| Improvement | Implementation | Verification | Remaining limitations |
|---|---|---|---|
| YOLO Dataset Export | ZIP action on Results cards, completed batch card, saved viewer and completed Quick Test. Optional held-out split and pseudo-label warning. | Real export handler, ZIP bytes, Python integrity check, multipart reimport, SQLite, two existing results read in memory. | Browser download prompt and file destination pending. No new human ground truth. |
| Standard YOLO and Roboflow Support | Added bilingual examples, selector and synchronized test toggle. Kept the two existing normalizers. | 16 valid cases and five unsafe paths checked before and after, including Python training YAML. | Windows host. Linux-style paths exercised, no physical Pop!_OS run. |
| Global Spacing | Shared filter controls with responsive widths. Results dates have separate stacked labels and inputs. | Inspected source for 21 page entries. React in both languages checked grouping, direction and labels. | Physical alignment and clipping at target widths require visual review. |
| Section Dividers | Real horizontal rules, themed border and responsive spacing between major groups. | Source placement review, rendered route components, CSS build. | Pixel contrast and rhythm pending. |
| Quick Test Discoverability | Reusable project and model link with the existing trust check. Direct links retain both URL modes. | Verified 15 active, validated local records against their manifests. One real checkpoint and project were selected through the rendered shortcut and studio with mocked network. | No live inference or native file picker run in this pass. |
| Fully Clickable Cards | Primary link or preview remains the keyboard target. Blank space and noninteractive text delegate to it once. | DOM tests for cards, selection, inline logs, dialog, checkbox, preview, Quick Test, explicit link and export. | Check real touch and keyboard navigation and browser focus return. |

## Dataset compatibility before and after

Before editing the guide, the existing `resolveYoloSplitPaths` and Python `_split_directory` already supported both conventions. The initial matrix used an independently constructed Roboflow prefix. The final matrix uses the exact UI generator. Each row covers both forward and backslash YAML paths with and without the test split, using different JPEGs in each split. The wrapper is removed by the importer before Python reads the extracted dataset.

| YAML convention | ZIP layout | Before | After |
|---|---|---|---|
| Standard `train/images`, `valid/images` | Root | 4/4 READY | 4/4 READY |
| Standard | One wrapping folder | 4/4 READY | 4/4 READY |
| Roboflow `../train/images`, `../valid/images` | Root | 4/4 READY | 4/4 READY |
| Roboflow | One wrapping folder | 4/4 READY | 4/4 READY |
| Repeated parent, unrelated folder, absolute Unix path, drive path, internal traversal | Unsafe YAML | 5/5 blocked | 5/5 blocked |

All valid archives passed the actual multipart import handler in a temporary database with a fixture session. The tests checked the ordered vehicle and license-plate mapping, untouched source YAML, a training image with its annotation, normalized `training.yaml` and optional test presence. Python loaded the **same extracted folders**, checked counts and wrote the training YAML used by the engine. Each output directory resolved to the same folder as TypeScript. A preliminary literal path equality check failed on Windows. The test uses filesystem identity to compare canonical paths. This required no importer fix.

Roboflow's one leading `../` is recognized only as a supported split spelling. The directory must exist under the authorized dataset root. Both layouts `train/images` and `images/train` and the `valid` or `val` aliases remain available. Unsafe split references produced INVALID versions without normalized training files, and Python rejected them. Unsafe ZIP entries, invalid roots, symbolic links, file counts, size limits and traversal checks remain in force. Copy feedback, clipboard refusal and both guide formats are covered in English and Arabic.

## Export behavior and scientific limits

The authenticated read-only endpoint is `GET /api/jobs/[id]/yolo`. Add `?test=1` to request a held-out split. It accepts a completed analysis job, including a temporary Quick Test. It checks the job's original image set, project-scoped image rows, authorized storage keys, file hashes, stored source digest when present, dimensions, mapping and box bounds. Class IDs come from the historical engine manifest or the corresponding model in the same project for older results. Inconsistent data fails the export. It never silently drops an invalid object or substitutes a screen capture.

The archive uses sequential unique stems, matching TXT files, original image bytes, ordered class names and portable YAML. A label row uses the zero-based class ID and normalized center X, center Y, width and height computed from the original pixel corners. Empty detections produce empty TXT files. Overlay filters, zoom and opacity have no effect. Current manual corrections change OCR or record associations, not detection coordinates. Neither the correction records nor OCR fields, private links, credentials, original filenames or project details are serialized. Original image pixels and embedded metadata remain intact and may themselves be sensitive. Keep exports private.

- Single image gets a train folder and class map only. The dialog and YAML explain that a separate validation set must be added. A single file pair is reusable annotation material.
- For two or more, validation uses about 20% with at least one image. The optional test split uses about 10% with at least one when there are three or more images. The remainder is training. Assignment is deterministic by content hash with a positive example reserved first for training, then validation, then test when available. No original crosses splits.
- These are model-generated pseudo-labels. Inspect boxes, missed objects, background-only splits and near-duplicate scenes before training. A random-looking file split is insufficient to establish independent performance on a new camera or subject.
- A file-backed ZIP uses the uncompressed STORE method with CRC32, generated ASCII paths and a small central directory. The server checks one original at a time and streams the ZIP without writing an export file. The browser receives the blob before requesting a download. Preparation is indeterminate, and completion means the browser received a download request. The current 512 MiB archive and 64 MiB entry limits apply. For larger sets, use smaller batches.
- Prediction JSON and CSV options moved under **Other formats**. The optional records CSV stays behind its preference. Training CSV, evaluation metrics, weights and packages remain available.

### Export evidence

| Case | Actual result |
|---|---|
| Isolated saved prediction with three colliding original filenames | Seven ZIP entries, three byte-identical originals, two boxes and one empty label. One image per split when test requested. Repeated output identical. Without test the split was 2/1. |
| Known boxes on 48 × 36 images | Corners (12,9)–(36,27) yielded `1 0.5 0.5 0.5 0.5`. Full frame yielded `0 0.5 0.5 1 1`. Filenames and fictional private fields did not leak. |
| Actual reimport into isolated SQLite | HTTP 201, READY, ordered class map intact. Python zipfile CRC and dataset loader confirmed 3 images and 2 annotations. No original job or image changed. |
| Temporary Quick Test fixture | Three entries, one original and label, ordered classes, no val/test, still unsaved. |
| Existing saved prediction, read-only | 342,425 bytes, 3 originals, 13 detections, train 2 / validation 1. No validator issues. |
| Existing saved Quick Test, read-only | 136,118 bytes, 1 original and 2 detections. Expected missing validation configuration and split diagnostics if treated as a training dataset. |
| Failures | Unauthorized session, unfinished job, wrong class, invalid coordinates, cross-project reference and unavailable original rejected. The UI translates the failure and prevents a second submission. |

The two real archive checks ran in memory and used existing predictions. They did not reimport into the owner's workspace. SQLite mutation tests used temporary databases. No owner result was saved, renamed or modified.

## Routes and files reviewed

The 21 `page.tsx` entries match the prior V1 inventory. Rows below describe the source and component review. Only the sign-in redirect was reached in the permitted browser. Route files are under `src/app/(platform)` except root and sign-in. Component names below refer to `src/components/*.tsx`. Unchanged entry points are included to make the coverage explicit.

| Route | Focus and affected files |
|---|---|
| `/` | Existing session redirect. No cards or export surface. |
| `/sign-in` | Existing form and theme. Observed the English sign-in page when requesting Results. |
| `/dashboard` | Full metric links use shared navigation feedback. No false pointer on static information. |
| `/projects` | `project-manager` project body and explicit link open the same project. Search and action spacing. |
| `/projects/[id]` | Overview cards link to their sections, including optional knowledge. Ready-model list and individual Quick Test shortcuts. Divider before editing. |
| `/datasets` | `dataset-list`, `dataset-format-guide`. Full dataset links, wrapping filters, section break and exact YAML example selector. |
| `/datasets/[id]` | `dataset-details`, `dataset-explorer`, `dataset-management`. Split and class controls, separators, specific training and model destinations and eligible shortcuts. |
| `/classes` | `class-browser` filters and independent color controls. |
| `/training-jobs` | `advanced-training-studio`, `job-history`. Eligible custom source shortcut, separated sections, training card opens monitor. Logs stay inline. |
| `/training-jobs/[id]` | `training-job-detail`. Linked output model readiness, Quick Test, history and plot separation. |
| `/models` | `model-registry`. Card opens the focused model via query parameters. Focused card avoids linking to itself. Test, evaluation, fine-tune and management controls remain separate. |
| `/evaluation` | `evaluation-dashboard`. Selected and comparison models have scoped Quick Test actions. Major content separated below navigation. |
| `/analysis-jobs` | `prediction-page`, `ai-studio`, `job-history`. Prediction Job remains default. Completed output has export. History can open saved results or target Quick Test in place. |
| `/quick-test` | Same Prediction Studio, `quick-test-model`. Selected project and model, immediate single-file input, export before or after save. No implicit save. |
| `/results` | `results-list`. Search, dates, filters, saved card links, test, export, archive and deletion confirmation. |
| `/results/[id]` | `result-viewer`, `vision-studio`. Prominent export and model shortcut, separated sections and viewer controls. Existing alternate formats available. |
| `/images` | `image-library-gallery`. Preview by card or primary control. Source filter and independent selection. |
| `/image-sources` | Existing optional page and controls reviewed. No separate detail route to invent. |
| `/knowledge-base` | `knowledge-manager`. Search controls, independent record actions and group spacing when enabled. |
| `/settings` via `/[section]` | Major settings groups separated. Optional features remain opt-in. |
| `/system-status` | Section boundary and existing optional storage diagnostics. |

### Shared implementation files

- `src/app/globals.css`, `src/components/ui/navigation-card.tsx` and `src/lib/i18n.ts` supply toolbar, date, divider, card and localized control behavior. Results uses one, two or four columns based on the container at 22 and 46 rem. Each date label has a 0.375 rem gap above its own LTR date field. The divider is a full-width themed rule.
- `src/components/yolo-export.tsx`, `src/lib/yolo-export.ts`, `src/app/api/jobs/[id]/yolo/route.ts`, `src/server/exports/yolo.ts` and `src/server/exports/stored-zip.ts` implement the download. `src/lib/dataset-guide.ts` supplies the examples.
- `src/components/quick-test-link.tsx`, `src/server/models/quick-test.ts`, `src/server/jobs/history.ts`, `src/lib/evaluation-data.ts` and `src/app/api/jobs/[id]/monitor/route.ts` supply scoped navigation and readiness. A completed job alone cannot establish trust. The check uses an active project, a non-archived validated model, its artifact and trusted manifest and class mapping. Inference keeps its own checks.
- `tests/fixture-images.ts`, `tests/prediction-export.test.ts`, `tests/portable-dataset.test.ts`, `tests/owner-corrections.test.tsx`, `tests/quick-test-real-model.test.tsx` and `tests/prediction-studio.test.tsx` cover the changes.

## Verification on Windows

| Check | Result |
|---|---|
| `npm.cmd run typecheck` and `npm.cmd run lint` | Both exited 0. |
| Focused checks | Export, importer, bilingual guide, model shortcut and studio state, optional features, vehicle review, history and result interactions passed in the final suite. |
| `npx.cmd vitest run --maxWorkers=2` | **248 passed in 73 files**, zero skipped, 68.37 s. Local optional QA inputs, read-only model DB and dataset Python configured. Some checks require these private inputs and can skip on a clean clone. |
| Python | 6 passed in `ai/tests/test_core.py`. Two more passed for `test_dataset_and_device_preflight_uses_real_splits_and_normalized_yaml` and `test_device_preflight_and_portable_split_paths`. Also ran the importer and export Python cross-checks inside Vitest. |
| `npm.cmd run build` | Passed, Next.js 16.5.1 production build including the YOLO route. |

Focused tests caught a hidden dialog exposing optional wording and card navigation firing on text selection. The dialog now mounts only when opened. Selection uses the actual range intersection with the card. Retests passed, including inline logs and confirmation controls. JSDOM used stand-ins for native dialog methods and browser navigation. The ten-file draft, one explicit library selection, device and unsaved review test uses mocked requests. No live prediction, training or retraining was requested from the engine during this verification.

## Browser and owner acceptance

The web and AI listeners were present on 3001 and 8000. The permitted in-app browser redirected `http://localhost:3001/results` to `/sign-in`. The separate desktop browser session was unavailable through the supported browser interface. No password, cookies or access-control changes were used. Authenticated visual, native download and touch acceptance remain open. Component assertions cannot establish pixel spacing.

1. Sign in locally. Check English LTR and Arabic RTL in light and dark themes at 360, 390, 768, 1024 and 1440 CSS pixels. On Results check From and To with adjacent selects, tab order, visible focus, wrapping and no page overflow. Check the other filters, viewer toolbar and major dividers on the routes above.
2. On Datasets, switch Standard YOLO and Roboflow, toggle test and copy. Check the pasted paths and optional test line against the live example.
3. From a project, dataset dependencies, training history and detail, registry list and focused view, evaluation and comparison, and Results, try an eligible Quick Test. Confirm the expected project, model and immediate single-image picker. An unready checkpoint must not offer inference. Check Back and Forward without discarding a draft.
4. Open a saved multi-image result. Hide a class and zoom. Export with and without test, then inspect original images, labels and split counts. Use a disposable project if repeating the import. Check the single-image warning by exporting a completed temporary Quick Test. Verify it stays temporary until explicitly saved. Save and reopen if desired.
5. Click a card body, follow its explicit primary link with Enter, then use nested links, logs, checkboxes, disclosure, export, preview and edit independently. Select text. Cancel any archive or delete prompt. Check touch scrolling and tapping without double navigation.
6. With all four preferences off, confirm standalone OCR remains available. Enable Knowledge Base Integration, storage diagnostics, original training artifacts and Image Sources independently, inspect their pages, then restore the original preferences. No private records should appear in the ZIP.

## Publication and updates

### Git review

The working tree contains several prior V1 passes. With this report, 361 files are tracked, 96 modified and 38 new, with zero staged. No tracked path matched ignore rules. The lockfile dependencies and development dependencies match package.json. The environment example, schema, migration lock and seven migrations are tracked. This pass adds no migration. Keep all seven on both installations.

A scan of tracked and non-ignored new files found no current local secret values, private runtime filenames, missing files, case collisions or unresolved case-sensitive source aliases. Credential-shaped literals were fixtures in authentication and engine error tests. The only binary files identified were the existing Arabic PDF manual and favicon. The manual was the only file over 1 MiB. Git ignored local environment files, SQLite, backups, private images, QA logs, model weights, ONNX and the virtual environment in representative checks. Do not force-add runtime data or export ZIPs. Review the final diff and any new files added after this check.

### GitHub Desktop on the publishing Windows machine

1. Finish the visual checks above. With services stopped, restart from the project root using `npm.cmd run start:local` if needed. Avoid a second launcher when already running. This workspace was on port 3001 with the engine on 8000. Use the web address configured for the installation.
2. Open the existing LocalVision repository on `main`. Choose **Fetch origin** and check for divergence. Preserve local changes if the remote has moved. Review **Changes**, including all intended earlier V1 files. Include both new API directories, shared components and libraries, export and model helpers, Python profile and startup scripts, tests and reports. Selecting only tracked modifications will break the build.
3. Confirm the remote is the intended private repository and local data is absent. Suggested summary **Finish V1 prediction exports, dataset guidance and model navigation**. When satisfied, choose **Commit to main**, inspect **History**, then **Push origin**. Verify the new route, helpers, lockfile and migrations on the remote. No stage, commit or push was performed here.

### Existing Windows and Pop!_OS installations

Use these steps on a clean receiving checkout after publication. Stop both services with Ctrl+C. Keep a private backup of the existing local configuration and storage outside Git. Check `git status --short` first and resolve local changes before updating. Use the supported Node 24 profile or a working compatible runtime and existing Python environment. Run one line at a time and stop on any error. Confirm **Verified SQLite backup** before pulling. The backup command assumes the existing installation has its local Node tools. See [the detailed backup procedure](github-and-popos-update-readiness.md) for the alternative and storage copies.

Windows PowerShell, from the receiving repository root

```powershell
git status --short
.\node_modules\.bin\tsx.cmd scripts/backup-db.ts
git pull --ff-only origin main
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

Pop!_OS, from the receiving repository root

```bash
git status --short
./node_modules/.bin/tsx scripts/backup-db.ts
git pull --ff-only origin main
npm ci
npm run setup
npm run start:local
```

The install and setup lines cover older V1 checkouts. They can be skipped for this correction alone when Node dependencies, generated Prisma client, migrations and storage are already current. Keep the existing CPU or CUDA profile. Do not replace the local `.env`, SQLite file or private storage from the other computer. Git carries code and documentation. If demo data is needed, transfer trusted model packages and private data separately using [the transfer guide](../windows-publication-and-transfer.md). Check System Status, reopen an existing result and verify a model shortcut and ZIP export on each receiving machine. A physical Pop!_OS update was not run here.
