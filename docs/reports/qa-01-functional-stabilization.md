# QA 01 — Functional stabilization

## Acceptance decision · 27 December 2026

**Phase 2 follow-up · 47 of 48 cases passed.** QA-T05 now passes with two real interrupted workers and resumed sessions. QA-A04 remains blocked in the available browser. See [Phase 2 evidence](qa-02-ai-prediction-reliability.md). The counts and artifacts below describe the original Phase 1 run unless specifically updated.

The authenticated Windows browser completed the real project, dataset, training, model, prediction, viewer and fictional Knowledge Base workflows in **QA - Functional Testing**. The original disabled Start Prediction symptom did not recur. Fresh valid browser authentication still requires the owner. See the matrix below for the scope of each pass.

The owner authorized this continuation on the existing workspace. The earlier rejection of a separate preview was respected. No second instance, new administrator, authentication bypass, database reset, migration, installation, commit or push was needed. The web service used localhost port 3001 and the engine used 127.0.0.1 port 8000. Port 3000 was left alone. The web and engine processes were restarted separately for the outage check.

### Data protection and durable evidence

- The SQLite online backup API and `quick_check` verified `storage/backups/localvision-platform-management-2026-12-27T08-48-05-448Z-191f521f-16c8-444b-8140-d1c72e1002a8.db` before mutations. A second verified backup at `09-05-43-697Z` preceded reference-protection tests.
- Read-only comparison with the first backup checked original rows in Project, Dataset, DatasetVersion, ObjectClass, ModelRecord, ImageSource, ImageBatch, LibraryImage, Job, KnowledgeEntry, KnowledgeField, ClassKnowledgeAssociation, KnowledgeDetectionLink and ModelKnowledgeClassMap. No original row differed or went missing. SQLite reported `ok` and zero foreign-key violations. This comparison excludes authentication sessions and routine activity logging.
- The project is active at [QA project](http://localhost:3001/projects/cmy5lwqyw0006w1h818ezhwzc). Its slug is `qa-functional-testing`. Browser inputs remain under `storage/qa-functional-1227/`. The real images came from the existing Santu dataset. `image-index.json` maps the QA filenames. The small YOLO ZIPs keep their original photographs, label files, YAML and dataset documentation. QA-only models, images, records and job evidence remain available for inspection.
- Final workspace totals were 3 projects, 11 dataset versions, 22 classes, 8 models and 38 library images. QA added one dataset with five versions, two classes, two registered models, one source, one batch, 16 distinct library images, three fictional records, one field and nine jobs. Five saved analyses contain 18 image results and 53 detections. All 16 image hashes and all 18 annotated-file references checked out. System Status ended with zero missing references. The seven potential unreferenced files are review candidates only. Nothing was cleaned up automatically.
- The current matrix supersedes the old isolated-workspace blocker. Browser rows used the authenticated in-app browser and real file choosers unless stated otherwise. “Pass” describes only the behavior in that row. The defect register records failures seen before a passing retest.

## Functional acceptance matrix

| Case | Feature | Execution method | Expected behavior | Actual behavior and evidence | Status | Defect |
| --- | --- | --- | --- | --- | --- | --- |
| QA-A01 | Protected pages | Browser and prior HTTP | Reject anonymous requests | Anonymous `127.0.0.1:3001/projects` redirected to sign-in. Earlier probes returned 401 for projects, jobs, engine status and tokenless engine hardware. | Pass | — |
| QA-A02 | Empty and invalid login | Browser | Explain both empty fields and reject bad credentials | The form requested a valid email and password. A fictional invalid user received the generic credentials error. | Pass | — |
| QA-A03 | Existing valid session | Browser | Open protected pages after navigation, reload and service restart | Owner-signed-in localhost session reached dashboard, all test routes and saved results across the restart. | Pass | — |
| QA-A04 | Fresh valid login and return after logout | Browser | Reauthenticate with owner credentials | After the reported sign-in, the in-app browser still redirected Dashboard to sign-in on localhost:3001. No accessible new session was observed. Credentials were neither requested in chat nor reset. | Blocked | — |
| QA-A05 | Login, session, logout and registration disabled | Better Auth integration with isolated SQLite | Valid credentials work, invalid credentials and public sign-up fail, sign-out revokes session | `tests/auth-isolation.test.ts` passed. This exercises the authentication API with fictional credentials. | Pass | — |
| QA-A06 | Sign out | Browser | Return to sign-in and protect the dashboard | The Sign out button returned to localhost:3001/sign-in. Opening Dashboard immediately redirected to sign-in again. | Pass | — |
| QA-P01 | Project creation | Browser | Validate the name and prevent slug conflicts | An empty name required two characters. Created the QA project, then the duplicate attempt produced a readable conflict. Only one QA project exists. | Pass | — |
| QA-P02 | Editing and discarding | Browser | Persist saved edits only | Changed name and description, restored the requested name, and reloaded an unsaved draft. Saved text persisted. The edit form has no separate Cancel button. Cancel in the archive dialog left the project active. | Pass | — |
| QA-P03 | Archive, isolation and restore | Browser | Retain dependents and exclude archived projects from new work | Archived and restored before and after populating the project. Prediction and Quick Test excluded it while archived. The 10-image result reopened. Restoring made both models selectable again. | Pass | — |
| QA-P04 | Dashboard and dependencies | Browser and SQLite | Match counts and navigate to scoped data | Dashboard counts above matched the database. The project showed 1 completed training job, 0 active, 2 models, 16 images and 5 completed analyses. Links opened dataset, Training Studio and Prediction with QA selected. | Pass | 012 |
| QA-D01 | Invalid YOLO ZIP | Browser | Preserve validation evidence and block training | `QA-invalid.zip` without YAML created Invalid v1 with the missing-data.yaml issue. It was absent from ready training choices. | Pass | 009 |
| QA-D02 | Valid YOLO ZIP | Browser, archive and SQLite | Preserve split membership, mappings and box counts | `QA-Santu.zip` imported as Ready v2. Train 16, validation 6, test 5. Index 0 license-plate had 37 boxes and index 1 vehicle had 48. The two-car photo showed four aligned annotations. | Pass | 013 |
| QA-D03 | Repeat and versioning | Browser | Avoid an accidental identical version and allow changed archives | Before the fix an identical repeat created v3. Afterward the same upload was rejected with existing-version guidance. `QA-v2.zip` with changed metadata produced Ready v4. The earlier versions remain. | Pass | 003 |
| QA-D04 | Multi-box accounting | Browser, direct original ZIP validation and SQLite | Count images once and every box separately | The corrected validator returned 27 labelled images and 85 objects on the original ZIP. `QA-count.zip` imported as Ready v5 with one image per split, 3 labelled images, 7 plates and 7 vehicles. | Pass | 013 |
| QA-D05 | Dataset restrictions | Browser and direct route test | Preserve linked annotations | Version 2 exposed Archive and linked one model, a completed job and a cancelled job. There is no permanent version-delete UI. The DELETE handler returned 409 in the test with mocked references. | Pass | — |
| QA-D06 | Unsafe layouts | Automated ZIP fixtures | Reject escaping paths and invalid boxes, handle supported Roboflow layouts | `tests/yolo-validation.test.ts` passed. Malicious archives were not uploaded to owner storage. | Pass | — |
| QA-C01 | Class configuration | Browser and SVG inspection | Keep immutable names, indexes and common project colors | Filtered by project and “plate”, saved a description and `#a855f7`, reloaded, then verified the color in ground truth, the result legend and box stroke. The validated model still advertises license-plate and vehicle. | Pass | 012 |
| QA-T01 | Presets and constraints | Browser | Validate before starting | CPU-Compatible showed CPU, 20 epochs, 320 px and batch 2. Quick Smoke Test showed one epoch. Zero epochs blocked preflight. Changing configuration disabled Start until a new successful check. | Pass | 004 |
| QA-T02 | Scratch and resume modes | Browser preflight | Check scratch and require a genuinely interrupted run | Scratch passed with a small-split warning. Resume without a compatible interrupted job was rejected. The obsolete error cleared when changing modes. | Pass | 004 |
| QA-T03 | Official pretrained mode | Browser and real CUDA worker | Observe progress after refresh, one epoch and registered artifact | [QA bounded smoke](http://localhost:3001/training-jobs/cmy5lzswi0015w1h8gni0k24k) showed Running after refresh, then Completed 100% with a registered model and evaluation. | Pass | — |
| QA-T04 | Fine-tune and cancel | Browser and real CUDA worker | Validate the custom source, cancel without a usable output | [QA bounded cancellation](http://localhost:3001/training-jobs/cmy5mgrcl006fw1h8wlxd3zbi) used the imported validated QA model and v2 with a three-epoch cap. Cancel training yielded Cancelled after reload. No spurious model appeared. | Pass | — |
| QA-T05 | Resume an actual interrupted run | Phase 2, live engine and app services | Resume compatible optimizer state | Two verified epoch-2 checkpoints continued at 3/5 with 255 AdamW entries and scheduler index 1. Both reached 5/5, evaluated and registered. A mismatched checkpoint was correctly refused. No browser resume click was claimed. | Pass | QA02-D01, QA02-D02 |
| QA-M01 | Model transport and trust | Browser download/import and independent SHA-256 | Restrict imported weights until verified | Downloaded the trusted Santu portable ZIP, imported into QA as Registered, checked the independently computed source hash and confirmed Validate checkpoint. It became Validated and Ready for inference. | Pass | — |
| QA-M02 | Metadata, compatibility and protection | Browser | Filter by name/status, edit the QA copy, protect referenced weights | Renamed the copy `QA Santu 50`, edited notes, filtered Validated, and saved the license-plate and vehicle OCR bindings. Deletion was refused due to historical jobs. | Pass | — |
| QA-E01 | Evaluation | Browser and saved files | Keep validation and test distinct and accurately rounded | KPI values matched both split JSONs below. Class table, expanded loss dialog, confusion matrix and Precision–Recall plot opened. Loaded plot widths were 3000 and 2250 px. | Pass | — |
| QA-E02 | Comparison and absent metrics | Browser, reversible QA-only file hold | Withhold incompatible deltas and missing data | Santu versus Esmeralda displayed the different-version warning. Temporarily renaming the QA copy’s test JSON made all four test KPIs Unavailable. Restoring it returned test Precision 84.8% and Recall 79.6%. | Pass | — |
| QA-I01 | Source and batch | Browser | Persist source edits and link uploaded images to the optional batch | Created QA Santu photographs in Image Sources. Edited it to QA Santu edited with a description under Image Library management. The separate QA library set batch held three images. The upload form offered no source assignment. | Pass | — |
| QA-I02 | Multiple upload, removal and duplicate | Browser | Only distinct remaining files enter the library | Selected QA-13 through QA-16 plus existing QA-12, removed QA-16, then uploaded. UI reported 3 added, 1 duplicate and 0 invalid. Project/name filters found QA-15. | Pass | 012 |
| QA-I03 | Archive and protection | Browser | Make archived images unavailable and preserve references | Archiving QA-15 hid it. Show archived exposed it with disabled selection. Restore brought it back. Delete on QA-7 returned the saved-result guard. A separate verified source copy existed. | Pass | — |
| QA-I04 | Explicit selection | Browser | Carry just the checked library image forward | Checked only QA-7, followed Predict selected, and saw 0 new and 1 library image with the model prerequisite. | Pass | — |
| QA-R01 | Prerequisites and removal | Browser | Provide reasons and avoid duplicate selections | No model and no input showed distinct instructions. Selected eleven, removed QA-11, selected QA-1 again and saw one duplicate skipped. Advanced stayed collapsed. Start Prediction enabled. | Pass | — |
| QA-R02 | Ten new images and refresh | Browser, CUDA and SQLite | Submit exactly the visible ten once, keep job state through reload | A single submission added QA-1.jpg through QA-10.jpg in order, with no library items selected. Start disabled during the active job. Reload showed Running. The saved output had 10 images and 26 detections. | Pass | 005 |
| QA-R03 | Mixed selection | Browser, CUDA and SQLite | Include only explicit existing images | QA-11 started with zero library selections. Checked QA-7 only. Configuration and result both contained QA-7 and QA-11. Two images, five detections. The next form had zero selected. | Pass | 005 |
| QA-R04 | Repeated submission | Browser plus mocked form regression | Lock in-flight actions | Disabled button and wait reason observed during execution. One row for the ten-image request. The mocked double-click test called upload once. No forced duplicate HTTP requests. | Pass | 005 |
| QA-R05 | Cancel and recover | Browser, CUDA and SQLite | Preserve cancellation and allow new work | Cancelled the QA-1 to QA-4 library-only job through its confirmation. Live and history showed Cancelled without a result. A fresh QA-12 upload completed with nine detections. | Pass | 005 |
| QA-R06 | Real submission failure | Browser with engine stopped | Prevent normal submission, preserve failure on history retry | Selected model and QA-7. Offline blocked Start. Retrying the cancelled job produced a separate Failed job with no started time. The connectivity explanation persisted after recovery. | Pass | 010, 011 |
| QA-R07 | Real retry | Browser, CUDA and SQLite | Preserve all settings and the previous states | Retry connection enabled Start with the selection preserved. Retrying the original cancelled job after the fix retained both OCR classes, completed 4 images with 11 detections and displayed RapidOCR output. | Pass | 005, 010 |
| QA-Q01 | Quick Test | Browser and CUDA | Retain a result only after explicit save | Uploaded QA-16 once. Saw queued, running, temporary 100%, Save to Results and saved. Reopening and reload showed plate 95.5% and vehicle 91.1%. | Pass | 012 |
| QA-V01 | Viewer geometry | Browser, screenshot and SVG | Keep image and boxes registered | Reviewed image 7, zoomed to 71% then actual size. Drag changed the translation from (−221.5, −96.5) to (−292.5, −249.5) at scale 1. The plate stayed boxed. Fill opacity changed 20% to 0% without losing outlines. | Pass | — |
| QA-V02 | Filter, navigation and export | Browser and downloaded files | Preserve data across views and downloads | Plate filter left one listed object on QA-7. Next and Previous went 7 → 8 → 7. Downloaded JSON had 10 images. Both CSVs had 26 data rows and one header. The knowledge export contained the fictional owner snapshot. | Pass | — |
| QA-K01 | Fields and records | Browser | Require a name, retain edits, enforce project uniqueness | Added searchable text field QA Owner (`owner`). Created QA Fictional Car, QA-101, Demo A. Empty creation was disabled. A duplicate showed a project-unique field error. After matching, edited the record and owner. | Pass | — |
| QA-K02 | Valid CSV and isolation | Browser | Preview, import, filter and isolate | The mapped valid.csv showed 2 valid and 0 invalid. Imported Fictional Car B / QA-202 and C / QA-303. Searching QA-101 returned one record in QA and no records in Vehicle & Plate Comparison. | Pass | — |
| QA-K03 | Invalid CSV | Browser and isolated SQLite | Prevent partial or lossy imports | An unclosed quote blocked import. Duplicate QA-202 showed 0 valid and 1 invalid. An extra cell is now rejected with the translated column error. Reselecting the same file after switching projects displayed the correct current mapping. Atomic mixed-row rejection covered by direct route tests. | Pass | 006, 007 |
| QA-K04 | OCR review and historical lookup | Browser, real image, manual fictional lookup | Preserve detection, suggestion and saved snapshot | The plate on QA-7 visibly read **BBX 3499**. RapidOCR suggested the same at 97.4%. YOLO plate 86.8%, vehicle 95.0%, associated with vehicle 1. No automatic match. Entered fictional QA-101 manually. After editing the live record to QA Fictional Car edited / Demo A revised, reopening still showed Demo A, original name, manual method and original OCR. | Pass | — |
| QA-S01 | Service status | Browser and Windows listeners | Distinguish disconnected engine from database failure | With the engine down the database stayed Connected, engine Disconnected and CUDA unknown. Recovery showed CPU available, RTX 3070 Laptop GPU, CUDA 12.8, 20 logical CPUs and 31.7 GB RAM. | Pass | 001, 002 |
| QA-S02 | Integrity diagnostics | Reversible browser fault test and temporary-files test | Identify missing annotations without flagging rejected datasets | With QA-7’s generated PNG temporarily renamed, the corrected page identified its exact job. After restoration the missing count was zero. The original photo and all owner artifacts stayed untouched. | Pass | 008, 009 |
| QA-S03 | Settings and presentation | Browser | Switch language and theme independently | Opened Settings. Arabic CSV error, RTL navigation, dark theme and direction persisted after reload. English retained dark mode until switched to light. At 390 × 844, Arabic Results showed the plate under its aligned purple outline and 7 → 8 → 7 worked. English light Prediction fit the viewport. Original viewport and English light restored. | Pass | — |
| QA-PERSIST | Cross-page persistence | Browser, service restart, SQLite and filesystem | Retain links, model status and saved results | Historical QA-7 reopened after restarting the web and engine services. The job history reconciled on polling. Counts, source images, registered checkpoint hashes and annotated files checked against persisted data. | Pass | 005 |

## Defect register

Each number below uses the prefix **QA-01-**. Rows 001 and 002 retain the earlier findings. The subsequent cases were reproduced in this workspace.

| ID | Observed failure and cause | Fix and regression evidence |
| --- | --- | --- |
| 001 | System Status described the engine as offline when health was ready but system details failed. | Separate missing-detail and offline messages in `system-status/page.tsx`. `system-status-consistency.test.tsx` exercises both. Real disconnected and fully connected states checked. The partial-response branch used a mock. |
| 002 | Serial metadata reads caused a 21 s development request. | `storageUsage` batches 32 requests at a time. The earlier warm check returned the 9,730-file total in 4.264 s. This was a single observation. `storage-usage.test.ts` verifies counts. |
| 003 | The uploader incremented the version for an identical ZIP even under the same project and name. | `datasets/service.ts` checks the most recent Ready archive by length and streamed byte comparison. The API returns 409 and `DUPLICATE_ARCHIVE` in this case. Older imports with no saved ZIP remain importable. Retested identical and changed files. `qa-dataset-repeat.test.ts` checks the final chunk and legacy case. This is sequential repeat protection, without a new database constraint. |
| 004 | A failed resume preflight continued to instruct the user to select an interrupted run after switching modes. | Bound preflight and submission errors to the submitted configuration in `advanced-training-studio.tsx`. Retested resume → custom in the browser. `training-preflight-language.test.tsx` covers invalidation in Arabic. |
| 005 | Live Prediction reached Completed while the server-rendered history stayed Running. Successful uploads also remained selected as pending library inputs. | `ai-studio.tsx` compares live states with the history snapshot, requests a route refresh on transition, and clears submitted selections on success. Mixed, cancelled and retried jobs reconciled without manual reload. `prediction-selection-ui.test.tsx` covers refresh, in-flight locks and selection. A short refresh interval is still observable. |
| 006 | An extra CSV cell was silently discarded. Preview showed 1 valid and offered import. | The project knowledge handler rejects missing or extra cells and ambiguous headers before preview or import via `CSV_COLUMNS`. English and Arabic browser messages verified. `qa-knowledge-csv-integration.test.ts` verifies zero partial writes. |
| 007 | After changing projects, choosing the same CSV again could leave the panel blank because the native input retained the filename. | `knowledge-manager.tsx` remounts the picker per project, resets it after import and ignores superseded file reads. Repeated the same-file switch successfully. `knowledge-preview-ui.test.ts` checks late reads. |
| 008 | Diagnostics missed the deliberately absent PNG. Dotted filenames were passed to a directory-only validator and the error was swallowed. | `storage/diagnostics.ts` validates the job, directory and PNG basename separately. Browser retest detected the missing job and then cleared it. `qa-storage-diagnostics.test.ts` checks two annotations in the same job. |
| 009 | Two rejected ZIPs with no usable root YAML counted as lost dataset files. | Invalid imports are checked for their directory. Ready imports accept normalized or original YAML. The same diagnostics regression test checks both rejected and genuinely missing data. |
| 010 | Retry rebuilt only numeric and device settings. The offline retry row lacked the original plate/vehicle configuration. | `jobs/[id]/retry/route.ts` now forwards `identifierConfig` into normal submission validation. `qa-retry.test.ts` checks the full forwarded input. The real retry of the original cancelled job produced OCR. The pre-fix failure remains historical evidence. |
| 011 | An offline submission had a specific dialog but generic worker-failure text in both job lists. | Persist the stable engine category for new submission failures. Historical values are recognized only from known public engine messages. Both job summaries use localized keys, with generic fallback for private diagnostics. Verified the original failed job after reload and tested code safety in `qa-retry.test.ts`. |
| 012 | Single items used plural text in project, results, import, dataset, class, evaluation and status counts. Project cards counted “Model Registry” as a unit. | Added localized singular labels. Project card, overview and saved result rows were rechecked. `model-results-language.test.tsx` and `project-manager-language.test.tsx` verify rendered counts. |
| 013 | The importer incremented `labelledImages` inside the box loop. The private summary contained 85 labelled images for 27 actual photos. | Increment once per image with a valid box in `datasets/yolo.ts`. The real validator and new v5 upload passed. `yolo-validation.test.ts` covers multiple boxes plus a negative image. Existing JSON snapshots remain unchanged. Use split totals for historical image counts. |

## Real artifacts and measurements

The one-epoch QA run used official pretrained YOLO11n, QA Santu v2, CUDA, 320 px, batch 4, zero workers, AMP off, patience 1 and seed 42. The run recorded 21.66 seconds total and 3.40651 seconds on the epoch row. The job was deliberately small for functional verification. It is unsuitable as a replacement for the original detector.

| Split | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation, 6 images | 0.353% | 50.0% | 49.75% | 45.08% |
| Held-out, 5 images | 0.528% | 43.75% | 34.92% | 29.92% |

- [Smoke evaluation](http://localhost:3001/evaluation?modelId=cmy5m44cr001bw1h8ppz09tup) rounded these values to 0.4 / 50.0 / 49.8 / 45.1% and 0.5 / 43.8 / 34.9 / 29.9%. Plate test AP was zero. The comparison feature correctly withholds differences for the separately trained Santu and Esmeralda datasets.
- `storage/files/runs/job-cmy5lzswi0015w1h8gni0k24k/` contains `run.json`, `results.csv`, `weights/best.pt`, `evaluation-val/evaluation.json`, `evaluation-test/evaluation.json` and plots. The copied smoke checkpoint SHA-256 is `51bdec453563ff141cd39a5503f6569d6d1c57086ac4489f32839c941477bec9`.
- [QA Santu 50](http://localhost:3001/evaluation?modelId=cmy5m0xar0017w1h88uslnvuq) is the independently verified 50-epoch import used for all new predictions. The original and copied checkpoint SHA-256 is `5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e`. Its imported run folder is `storage/files/runs/portable-d6884a33-7119-463b-acaa-c2e247b24b62/`.
- Only QA artifacts were temporarily renamed for the missing-file cases. The restored held-out JSON and PNG matched their pre-test hashes (`b1dc1ece…9cd7` and `4e473205…3552`). No original run files were edited.
- Browser downloads in the Windows Downloads directory included `localvision-model.zip`, `analysis-results (1).json`, `analysis-results.csv` and `analysis-knowledge.csv`. These are local evidence, outside version control.

### Prediction evidence

Each completed row links to the actual local result. Engine output lives under `storage/files/analysis/<job ID>/` and engine job state under `storage/files/engine-jobs/<job ID>/` when the worker accepted a request. Seconds below are saved prediction processing durations.

| Workflow | Exact QA filenames, excluding .jpg | Outcome | Seconds |
| --- | --- | --- | ---: |
| [Ten new](http://localhost:3001/results/cmy5m4slc001zw1h8g35n01a0) | QA-1 through QA-10 | 26 detections across 10 images, 16 vehicles and 10 plates | 19.44 |
| [Mixed](http://localhost:3001/results/cmy5mdhxi0045w1h8o1x4jx82) | QA-7 and QA-11 | 5 detections | 4.62 |
| Cancel `cmy5mdslm004hw1h8u616b61r` | QA-1 through QA-4 | Cancelled, no result | — |
| [Single after cancellation](http://localhost:3001/results/cmy5me3uu004nw1h84u7mrttp) | QA-12 | 9 detections | 2.50 |
| [Quick Test saved](http://localhost:3001/results/cmy5mfwkr0065w1h8yqzw7n2v) | QA-16 | 2 detections | 3.16 |
| Offline retry `cmy5mqnyb0001w1f80wpzips0` | QA-1 through QA-4 | Failed before worker start, no result | — |
| [Recovered retry](http://localhost:3001/results/cmy5mt1jj0003w1f8m9nrh7wb) | QA-1 through QA-4 | 11 detections and OCR | 11.47 |

The original disabled-button cause remains unconfirmed. The browser accepted ten genuinely new files with no extra selection. An existing QA library was then available for the explicit mixed submission. The mocked eleven-ID test separately exercises ten new files plus one existing image in a single request. A visually correct RapidOCR reading on one real image does not establish automatic matching reliability. QA-101 was deliberately entered for a fictional record and is unrelated to the photographed vehicle.

## Final verification

| Check | Final outcome |
| --- | --- |
| TypeScript and ESLint | `npm.cmd run typecheck` and `npm.cmd run lint` exited 0 |
| Focused Vitest | 12 files, 37 passed |
| Full Vitest | 59 files, 157 passed with two workers and both saved real-output fixture paths |
| Python | 27 passed with Tesseract configured. One Starlette TestClient/httpx deprecation warning. |
| Production build | Next.js 16.5.1 compiled, typechecked and generated 29 of 29 pages. Browser checks used the development service. |

The full suite includes simulated engines, temporary SQLite, jsdom controls and replayed detector outputs. Only the real browser and job rows above establish live behavior. The Python OCR test uses a generated fictional plate. It is separate from the live RapidOCR observation. The previous 143-test and 146-test runs preceded these fixes.

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
$env:LOCALVISION_PHASE3_PREDICTIONS = (Resolve-Path 'storage/phase3-qa-c49292f9448a/cpu-predictions.json').Path
$env:LOCALVISION_REAL_CONSENSUS_PREDICTIONS = (Resolve-Path 'storage/plate-ocr-evaluation/real-consensus-predictions.json').Path
$env:LOCALVISION_TESSERACT = 'C:\Program Files\Tesseract-OCR\tesseract.exe'
npm.cmd run typecheck
npm.cmd run lint
npx.cmd vitest run --maxWorkers=2
& 'ai/.venv/Scripts/python.exe' -m pytest ai/tests -q
npm.cmd run build
```

## Remaining acceptance and owner steps

1. Sign in directly at [LocalVision](http://localhost:3001/sign-in) after the logout test. Confirm Dashboard loads, refresh, and follow the QA project’s Saved Results link. Open the 10-image run, select QA-7 and select the plate to inspect the original OCR and the manually matched snapshot. The owner’s password stays in the local form.
2. Inspect [QA02 resumed3](http://localhost:3001/training-jobs/cmy5o0t0c0001w1b86zlaassd) and its registered model. Earlier attempts remain interrupted in history. Their two successfully resumed run directories now contain finalized weights. Do not resume a completed, cancelled or mismatched checkpoint.
3. The historical importer summaries, including QA v2–v4, keep their original private labelled-image counters. Their visible image counts come from the split totals. New validations count correctly. The intentionally failed and cancelled jobs and the duplicate v3 remain so the owner can inspect them.
4. Browser coverage was representative on the Windows workstation. Forced session expiry, simultaneous concurrent uploads, a complete language/theme permutation of every page, Linux hardware and long training were outside these executed cases. The test did not change machine time, disable protection or crash a worker.
5. The existing web and engine services were left running separately for this test. On a later cold start with both service ports free, use the established launcher below with the existing configuration. Do not start another copy over the running services.

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
$env:WEB_PORT = '3001'
$env:BETTER_AUTH_URL = 'http://localhost:3001'
$env:AI_ENGINE_PORT = '8000'
$env:AI_ENGINE_URL = 'http://127.0.0.1:8000'
npm.cmd run start:local
```
