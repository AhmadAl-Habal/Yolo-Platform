# LocalVision AI · Owner acceptance refinement

27 December 2026 · Windows workstation · English and Arabic

The simplified workflows are implemented. Real engine verification, React interaction tests and protected browser acceptance are separate below. The available browser reached sign-in. Authenticated visual acceptance remains open.

## Issues and outcomes

| Owner issue | Cause and change | Evidence |
| --- | --- | --- |
| Too many setup controls | The new-run page rendered all initialization modes, raw numeric inputs, editable presets and a second settings review. It now shows project, ready dataset, name, architecture, epochs, device, preset and one start action. The official catalog is below the form. | React tests inspect the ordinary form, ensure only epochs is numeric and exercise project changes. |
| Empty preset and inconsistent defaults | The old initial configuration had three epochs and an unselected preset. Balanced now supplies the full starting values, 50 epochs and official pretrained initialization. | Form, schema, actual Balanced preflight. |
| CPU remained selected on Balanced | Partial preset merging retained the previous device, AMP, workers and other settings. Each preset now starts from complete defaults, retains architecture and any dedicated source mode, then reapplies device policy. Manual overrides persist across unrelated edits. | Captured RTX hardware and CPU fixture tests below. |
| Two actions to start training | Start depended on a separately verified form key. A synchronous submission lock and disabled fields protect one frozen payload through validation, checking and creation. The job endpoint rechecks before writing, reports fresh blocking diagnostics and stores warnings and codes. Failed checks keep the fields available for retry. | Double click, classified Arabic errors, failed check, successful retry and a second-check failure with no job. One real QA epoch. |
| Keep advanced capabilities | Fine-tune starts from a validated Model Registry selection. Interrupted job details offer Resume with the original configuration locked. Duplicate restores stored fields including scratch. Scratch and configurable advanced parameters remain available internally. Existing local custom presets were left intact. | Dedicated entry point tests, existing preparation and trust checks. Inspect historical settings in job technical details. |
| Prediction and Quick Test exposed different thresholds | Quick Test previously sent IoU 0.70. Both ordinary forms hide thresholds and Advanced settings. Both servers default to confidence 0.25 and NMS IoU 0.45. Explicit API overrides still work. Device is visible, with status and an unavailable CUDA option. | Request parsing, job POST and Quick Test form tests. Real single and batch inference below. |
| Upload selection and progress | New files are included automatically. Library choices remain explicit. Busy controls and synchronous locks prevent duplicate submission. Upload status, engine status, save and result reopening retain their existing paths. | Simulated uploads of 1 and 10, library-only 1, mixed 10 + 1, removal, duplicate click, failures and polling. These are component checks, not browser uploads. |
| Typing OCR classes from memory | Free text could differ in spelling, punctuation or case. Exact labels now come from the model mapping. Each role allows 1–10 distinct labels. Duplicate, overlapping and unknown names are rejected. Suggested classes preserve case, spaces, underscores and hyphens. | Registered metadata, UI checks for saved settings and ambiguity, isolated SQLite PUT/GET and reconnect tests. |
| OCR opt-out and unrelated models | Known unambiguous mappings can preselect. Ambiguous plate choices require enablement and explicit choices. Saved mappings win. Use **Save model settings** to persist changes, including off. Previous saved custom roles remain recoverable after switching off. Unrelated models hide the panel. Custom mappings remain configurable via the authenticated model identifier-config API. | Recognition still uses the existing confidence, association, review and snapshot rules. No OCR engine change. |
| Curves were hard to read | The monitor lacked explicit legends and Evaluation smoothed its lines. Both now use the same four straight-segment plots, distinct stroke patterns, localized labels, values, epoch controls, expansion and latest/best summaries. Gaps remain gaps. | Real artifact comparisons, bilingual pointer, range, tooltip and missing-value checks. |
| Missing values and export | The monitor converted an empty numeric cell to zero. Parsing now skips blanks and nonfinite values. An authenticated download returns the original bytes using a fixed file name, server-resolved run and storage containment. Missing data gives an unavailable state. | Missing and valid zero tests, anonymous 401, invalid or missing run 404, original byte comparison below. |
| Comparison context | The previous comparison baseline followed registry order even when the user selected another model first. Selection order now controls the baseline. Dataset labels include the version. Deltas require the same known version, same split and two real scores. | Separate validation and test cards, class results and saved plots retained. Santu and Esmeralda use different test images. No controlled head-to-head claim is justified. |

## What ran on this workstation

The existing web and engine listeners used ports 3001 and 8000. No service on port 3000 was stopped. The actual engine reported CPU and an available NVIDIA GeForce RTX 3070 Laptop GPU. All new persisted jobs belong to **QA - Functional Testing**.

- React was exercised in jsdom using the captured engine hardware response. The sequence was Balanced → CUDA, CPU-Compatible → CPU, Balanced → CUDA, manual CPU → CPU after changing project, architecture, epochs and name. Switching back from CPU-Compatible to each other preset restored CUDA. A delayed response respected a pending CPU preset. A simulated CPU-only response kept CPU selected with CUDA disabled. No physical CPU-only workstation was tested.
- Real Balanced preflight reported ready with a small-training-set warning on 16 training, 6 validation and 5 test images. Balanced training was not launched.
- The shared **Quick Smoke Test** preset went through two real preparation checks and one engine submission using official YOLO11n, CUDA, 1 epoch, 640 px, batch 4, workers 2, AMP, patience 1 and seed 42. [QA training job](http://localhost:3001/training-jobs/cmy5uu45e0001w1asehyp1bnl) went queued → running → completed, 100%. The app registered a [validated QA model](http://localhost:3001/evaluation?modelId=cmy5uuvtd0003w1aszu9n7h3z). The one-epoch run verifies execution only. No 50-epoch checkpoint was retrained.
- The [Santu CUDA job](http://localhost:3001/results/cmy5uq7xq0001w158m78lpse8) processed exactly QA-7.jpg, QA-10.jpg and QA-12.jpg in that order, with 13 detections. The [Santu CPU job](http://localhost:3001/results/cmy5uqrr6000tw158k1pzmdjs) processed QA-7.jpg alone, with 2 detections. Both used verified **QA Santu 50**, actual QA library images, the new suggested mapping and 0.25/0.45. Each job completed, disconnected from Prisma and was reread with identical image IDs. These were service-level jobs, not browser submissions or temporary Quick Test jobs.
- QA-7 returned one vehicle and one associated plate. RapidOCR suggested `BBX 3499` on CUDA (0.9741) and CPU (0.9943). A separate project-scoped lookup returned **QA02 fictional pickup**. Raw RapidOCR did not auto-link. QA-10 suggested `BEHM 927` (0.9919), previously disputed by a different Tesseract reading. QA-12 had three unreadable plate crops. OCR confidence alone cannot verify a plate.
- The new CPU output was replayed through the manual identifier route in isolated SQLite. A fictional record in the right project matched and the original snapshot survived a record edit and a fresh process. The full suite separately replayed the earlier consensus demonstration, including a matched tuning example, a conflict requiring review and three street-scene plates. This does not establish reliable automatic OCR matching. No fictional record was inserted into owner projects.

Local evidence is ignored under `storage/qa-02/`, including `owner-proof.log`, `owner-hardware.json`, `owner-smoke.log`, `owner-cpu.json`, `owner-cuda.json` and verification logs. Avoid publishing QA data or replaying the local job creation scripts.

## Scientific provenance and recorded data

The installed version was **Ultralytics 8.3.253**. Implementation details below refer to the local detection code for that version. Other package versions or imported models may differ.

1. `ai/src/localvision_ai/training.py` calls Ultralytics training. Its trainer writes per-epoch values to the run's `results.csv`. The package's `utils/loss.py` implements the losses, `models/yolo/detect/val.py` sets the 10 detection matching thresholds and `utils/metrics.py` implements AP, Precision, Recall and fitness.
2. `ai/src/localvision_ai/artifacts.py::training_history` strips header whitespace and converts nonempty cells to floats. `evaluation.py::evaluate` evaluates the selected checkpoint by split. `metric_payload` stores `box.mp`, `box.mr`, `box.map50`, `box.map`, class results and copied training history in `evaluation-val/evaluation.json` and `evaluation-test/evaluation.json` when available. Copied epoch history in a test artifact is still the training run's validation history.
3. Training results cross the engine contract in `src/server/ai/contracts.ts`. `src/server/ai/sync.ts` records job artifacts and model run references. The monitor API reads the real run CSV. Evaluation loads the registered run and split artifacts server-side through `src/server/evaluation/load.ts`. It prefers CSV rows, then saved history. It keeps saved curves available when structured data is missing.
4. `src/lib/evaluation-data.ts` handles trimmed headers, detection suffixes and known older AP aliases such as `metrics/mAP_0.5` and `metrics/mAP_0.5:0.95`. It ignores unrelated headers and preserves unavailable cells. `src/components/training-history.tsx` uses numeric epoch positions and percentages for scores. Loss values remain unitless. Summaries use the last recorded nonmissing observation and the minimum loss or maximum score, with the epoch of that observation. They do not select a checkpoint.
5. The model download uses `GET /api/models/[id]/metrics`. Job detail uses `GET /api/jobs/[id]/monitor?download=results.csv`. Both require the existing session and a database reference. The helper accepts only a valid run segment, verifies the resolved storage target, serves only original `results.csv` bytes as an attachment and requests private no-store caching. No artificial CSV is generated.

| Recorded field | Display and interpretation |
| --- | --- |
| `epoch` | One training pass, plotted at its recorded epoch number. |
| `train/box_loss`, `val/box_loss` | Box Loss. Weighted foreground mean of 1 − CIoU using target scores and the box gain. CIoU = IoU − ρ²/c² − αv, with center-distance, enclosing-diagonal and aspect-ratio terms. |
| `train/cls_loss`, `val/cls_loss` | Classification Loss. Summed binary cross entropy with logits against soft target scores, normalized by the sum of target scores with a minimum denominator of one, then scaled. |
| `train/dfl_loss`, `val/dfl_loss` | Distribution Focal Loss. Each edge distance between bins k and k+1 blends cross-entropies with weights 1−f and f for fractional offset f. The mean over edges is weighted, normalized and scaled. |
| `metrics/precision(B)`, `metrics/recall(B)` | Precision = TP/(TP+FP). Recall = TP/(TP+FN). Class means use IoU 0.50 at the confidence point maximizing smoothed mean F1 in this implementation. F1 = 2PR/(P+R). Smoothing inside that threshold-selection calculation is independent of the unsmoothed epoch plot. |
| `metrics/mAP50(B)`, `metrics/mAP50-95(B)` | AP integrates the interpolated precision envelope over 101 recall points using trapezoids. Mean across evaluated classes at IoU 0.50, or across classes and ten thresholds 0.50 through 0.95 step 0.05 respectively. The installed detection fitness weights are [0, 0, 0, 1] for P, R, mAP50, mAP50–95. Never infer the actual checkpoint from an isolated best value or rounded CSV. |

IoU is intersection area divided by union area. NMS compares overlapping predictions at inference. Evaluation compares predictions to labeled ground truth. A detection's confidence, OCR score and model-level performance are separate quantities. Training examples update weights. Validation monitors development. A widening training/validation gap can suggest overfitting. Held-out tests are independent final measurements.

### Epoch cross-check

The two 50-epoch files were `storage/files/runs/vehicle-santu-20261224T104413Z/results.csv` (6,442 bytes) and `storage/files/runs/vehicle-esmeralda-20261224T105805Z/results.csv` (6,464 bytes). A second reader indexed the original headers and compared all **1,000 values** and epoch numbers with the dashboard loader and both stored histories. Zero discrepancies. The download response helper preserved all bytes. React tests independently compared all ten visible values at epochs 1, 25 and 50 for each run. The table gives representative readouts.

| Run | Epoch | Train box | Val box | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Santu | 1 | 1.02496 | 0.99592 | 98.312% | 10.68% | 49.877% | 32.471% |
| Santu | 25 | 0.85664 | 0.93139 | 84.102% | 76.721% | 83.259% | 61.12% |
| Santu | 50 | 0.62016 | 0.80852 | 90.97% | 80.226% | 87.289% | 66.446% |
| Esmeralda | 1 | 1.46938 | 1.05464 | 0.76% | 65.307% | 32.862% | 23.288% |
| Esmeralda | 25 | 1.03262 | 1.13596 | 90.727% | 91.274% | 94.967% | 63.282% |
| Esmeralda | 50 | 0.81615 | 1.05873 | 93.438% | 91.756% | 96.333% | 67.255% |

The QA smoke epoch row recorded mAP50 **0.32317**. The separate checkpoint validation recorded **0.35552** and the held-out test recorded **0.15581** (rounded). The chart and split cards read separate measurements. There is no evidence of a CSV mapping error. Do not substitute one measurement for another or treat these as OCR accuracy.

## Changed files

- Training and device selection — `src/components/advanced-training-studio.tsx`, `compute-device.tsx`, `training-job-detail.tsx`, `src/lib/training-presets.ts`, `src/app/(platform)/training-jobs/page.tsx` and `src/app/api/jobs/route.ts`.
- Inference and OCR — `src/components/ai-studio.tsx`, `quick-test-model.tsx`, `identifier-config-fields.tsx`, `src/lib/inference-defaults.ts`, `ocr-classes.ts`, `src/server/quick-test.ts`, `identifier-config.ts`, `src/app/api/quick-tests/route.ts` and `src/app/api/models/[id]/identifier-config/route.ts`.
- Metrics and language — `src/components/training-history.tsx`, `evaluation-dashboard.tsx`, `ui/tooltip.tsx`, `src/lib/evaluation-data.ts`, `i18n.ts`, `src/server/evaluation/load.ts`, `raw-metrics.ts`, `src/app/api/jobs/[id]/monitor/route.ts` and `src/app/api/models/[id]/metrics/route.ts`.
- Tests under `tests/` — `owner-acceptance.test.tsx`, `owner-acceptance-download.test.ts`, `owner-acceptance-jobs.test.ts`, `training-field-copy.test.ts`, `training-preflight-language.test.tsx`, `prediction-selection-ui.test.tsx`, `quick-test-language.test.tsx`, `language.test.tsx` and `identifier-persistence.test.ts`.
- Guidance — `README.md`, `docs/platform-improvement-roadmap.md`, `docs/final-acceptance-checklist.md`, `docs/platform-owner-acceptance-checklist.md` and this report.

## Verification and limitations

| Check | Result |
| --- | --- |
| Focused Vitest with hardware response, real CSV paths and fresh CPU OCR replay | 51 passed in 11 files. |
| Full Vitest with two workers | 183 passed in 64 files, zero skipped in the final run. An earlier run passed 178/179. The failed test scraped a deleted numeric-input list. It now enumerates all 16 numeric preset fields and retains Arabic label/help, English fallback and custom-value checks. |
| TypeScript and ESLint | Both passed. |
| Next.js 16.5.1 production build | Passed, including the new authenticated metrics route. |
| Python | 38 passed. One existing Starlette test-client deprecation warning about httpx. No Python code or dependencies changed. |
| Regression coverage | Dataset import/layout and validation, model trust, base weights, training and inference requests, Quick Test, result storage, OCR safeguards, project isolation, viewer zoom and scroll isolation, fill opacity, class colors and coordinate transforms. |
| Language and themes | jsdom checks exercised English LTR and Arabic RTL, dark/light toggles and storage, localized charts, pointer down/move and range changes, focus-triggered CIoU help and unchanged LTR image coordinates. These tests do not measure real pixel contrast, physical gestures or responsive layout. |
| Browser | The in-app browser's existing LocalVision tab was at sign-in. A fresh request for [Training Studio](http://localhost:3001/training-jobs) redirected to [sign-in](http://localhost:3001/sign-in). No protected browser interaction was marked passed. No credentials or sessions were copied. |

### Repeat the workstation checks

Run in PowerShell at the project root. The environment variables below point to the current workstation’s ignored QA evidence. On a clean clone, run the ordinary suite without local artifact variables and expect opt-in cases to skip. The focused run used `LOCALVISION_REAL_RAPID_PREDICTIONS=storage/qa-02/owner-replay.json` with the consensus variable unset. The full suite used the earlier real consensus inputs.

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run typecheck
npm.cmd run lint
$env:LOCALVISION_ACCEPTANCE_HARDWARE=(Resolve-Path 'storage/qa-02/owner-hardware.json').Path
$env:LOCALVISION_ACCEPTANCE_CSV='["storage/files/runs/vehicle-santu-20261224T104413Z/results.csv","storage/files/runs/vehicle-esmeralda-20261224T105805Z/results.csv"]'
$env:LOCALVISION_QA02_DEMO=(Resolve-Path 'storage/qa-02/demo.json').Path
$env:LOCALVISION_TESSERACT='C:\Program Files\Tesseract-OCR\tesseract.exe'
$env:LOCALVISION_PHASE3_PREDICTIONS=(Resolve-Path 'storage/phase3-qa-c49292f9448a/cpu-predictions.json').Path
$env:LOCALVISION_REAL_CONSENSUS_PREDICTIONS=(Resolve-Path 'storage/plate-ocr-evaluation/real-consensus-predictions.json').Path
npx.cmd vitest run --maxWorkers=2
& '.\ai\.venv\Scripts\python.exe' -m pytest ai/tests -q
npm.cmd run build
```

## Restart and manual acceptance

No migration, package install, retraining or database reset is needed. No prior dataset, trained model, job, result or linked snapshot was deleted or replaced. OCR choices use the existing notes column. The QA additions are local only. No Git staging or publication was performed.

The current listeners were still present on ports 3001 and 8000. If they are running, refresh the app. To restart, first wait for active jobs to finish and use Ctrl+C only in the LocalVision launcher terminal. Leave the separate service on port 3000 alone. From PowerShell run

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run start:local
```

Open [LocalVision AI](http://localhost:3001) and sign in locally. For assisted browser acceptance, sign in inside the Codex in-app browser on that same origin and leave it on the dashboard. No password is needed in chat.

1. **Training Jobs** — Choose **QA - Functional Testing**. Check official weights, Balanced, 50 epochs, CUDA and hidden advanced controls. Switch to CPU-Compatible, then Balanced. Confirm CPU → CUDA. Manually choose CPU, edit the name and confirm CPU stays. Check job details for recorded settings, logs and the one-epoch QA history. If repeating a live start, use Quick Smoke Test only on the small QA dataset. Confirm one start checks and creates only one job.
2. **Prediction** — Select **QA Santu 50**. Confirm Device is visible and thresholds are absent. Select ten images once. Check previews, removal, the total and enabled Start Prediction. Check library-only and mixed selection, keeping unrelated images unchecked. Review upload then inference status. Open Results and reload. For already stored images the app may reuse their IDs.
3. **Quick Test** — Use QA-7.jpg from `storage/qa-functional-1227`. Check device choice, temporary result, Save to Results and reopening. In both workflows check Santu labels `license-plate`, `vehicle` and Esmeralda labels `License-plate`, `Car`, `Motorcycle`. On a QA model only, disable OCR, save and reload, then re-enable and save. Check that a PPE-only model has no irrelevant OCR panel.
4. **Review** — Inspect the saved QA jobs linked above. Check the plate crop, suggested text, confidence, vehicle association and manual lookup. Review any identity against the actual image. Use fictional records only. Keep original detections intact.
5. **Evaluation** — Inspect Santu and Esmeralda by name and date. Compare the recorded epochs above, hover or tap, focus metric help, expand and close the charts and download the original CSV. Verify separate validation/test cards, class metrics, saved plots, unavailable states and the cross-dataset warning. Check that no difference is reported for incomparable datasets.
6. **Appearance** — Repeat core controls in English and Arabic, light and dark, desktop and narrow mobile. Check sticky navigation, form wrapping, chart labels, focus, tooltip placement, dialog scrolling, result navigation, wheel zoom without page scroll, translucent box fills and class colors. Physical Pop!_OS verification remains outside this Windows check.
