# Phase 1 — Prediction and Interactive Vision Studio

## Result and scope

Phase 1 changes are implemented in the shared Vision Studio used by prediction results, Quick Test, Dataset Explorer ground truth and Image Library. This report separates implemented and automated checks from visual acceptance that could not be performed. No model was retrained and no database migration was made.

The canvas had a React wheel handler calling `preventDefault()`, which can be ineffective with passive browser listeners. It now attaches a non-passive native wheel listener to the image canvas only, removes it on cleanup, and keeps normal scrolling outside that surface. Wheel zoom is bounded and anchored at the pointer; buttons and keyboard controls remain available. Fit, actual size, reset, pan and expanded view use the same image/box transform. Dragging now uses the accumulated pointer distance to distinguish a drag from a click, and cancelled pointers are cleared. The canvas remains touch-controlled without disabling scrolling elsewhere.

Boxes now use the existing project class color for their outline and a translucent fill. The **Display options → Fill opacity** slider has a 20% default, ranges from 0% to 80%, and shows its value. It is a viewer-session preference and resets to 20% on remount or page refresh. Selection and hover use stronger borders; object names and confidence remain available in the list, so color is not the only signal. Label placement is bounded to the image and uses a dark contrasting background. Underlying coordinates and prediction/ground-truth records are unchanged.

Previous work already shortened filenames while retaining an accessible full name, provided image position and navigation, collapsible thumbnails, class/confidence filters, synchronized selection, one crop, a single scrolling inspector, and distinct OCR/association/knowledge details. Those features were retained. The Prediction entry remains `/analysis-jobs`; batch uploads support removal and previews, and upload progress is distinct from engine state. Advanced settings retain confidence 0.25 and IoU 0.45 for batch prediction, and confidence 0.25 and IoU 0.7 for Quick Test. CUDA is selected only when reported available, and the engine fails rather than silently falling back if requested CUDA cannot initialize. Results report the actual job device.

## OCR investigation

Three detected crops from an existing owner result were inspected read-only. The visual transcriptions below are manual readings of these specific samples, not verified registration records or an accuracy benchmark. The crop images and detailed output are local and may contain sensitive data: `storage/vehicle-registration-verification/owner-unreadable-crops.png` and `storage/vehicle-registration-verification/phase1-ocr-findings.json`.

| Crop | Visual reading | Existing original, English PSM 7 | Selected alternate output | Observation |
| --- | --- | --- | --- | --- |
| 138 × 66 | `BBX 3499` | unreadable, no text | contrast 3×, PSM 11: `BBX 4493` | First group matches; `3499` was read as `4493`. |
| 96 × 63 | `XF 1521` | unreadable, no text | contrast 3×, PSM 7: `Urs`, confidence 0.0 | No reliable character match. |
| 192 × 99 | `UW-3932` | unreadable, no text | original, PSM 13: `�V-3932` | The numeric suffix matches; the initial letters do not. |

The implementation clamps pixel-coordinate crops, uses the configured local Tesseract executable with English data and PSM 7, parses word-level TSV and marks a result unreadable when no words are returned. The three empty results were reproduced with the installed executable. Additional PSM 11/13 and 3× grayscale/autocontrast trials did not provide consistent correct plate text. The exact deeper Tesseract recognition cause is not established. No automatic threshold was reduced and no preprocessing variant was silently promoted to the production pipeline. Users can retry OCR and manually enter a reviewed identifier; the original OCR, detection confidence, association and manual correction remain distinct. An earlier change to TSV parsing treats literal quotes as text; its regression test remains in place.

## Real computation and automated checks

The existing trusted Santu YOLO11n checkpoint and installed Tesseract were exercised via the engine using isolated test files and engine job artifacts. CPU batch results: a held-out vehicle image produced 4 detections and an associated OCR observation at about 0.517 confidence; a generated blank image produced 0 detections; a heavily blurred copy produced 1 detection without OCR. CUDA independently produced 4 detections on the vehicle image and OCR confidence about 0.614. Neither OCR candidate reached the existing 0.70 automatic lookup threshold. A cancellation reached cancelled, and a missing image was rejected. The test outputs are in `storage/vehicle-registration-verification/prediction-refinement.json`. These are engine/API checks, not browser upload or viewer checks.

A previous isolated application API test used a real Santu prediction, a manually corrected identifier and a clearly fictional knowledge record, saved it, restarted the web service and reopened the snapshot. That earlier check is documented in `vehicle-plate-dataset-comparison.md`; it was not repeated as a browser journey in this pass. No real automatic OCR-to-database match is claimed.

- Focused Vitest: 6 files, 19 tests passed. Tests include actual mounted React component behavior in jsdom for opacity, canvas wheel cancellation and list-to-box selection; native event cleanup and outside-canvas wheel behavior; bounds/opacity; landscape and portrait coordinate transforms, fit, pan and zoom calculations; identifier and prediction logic. jsdom is not a browser rendering or touch-device test.
- Python engine and identifier tests with actual Tesseract configured: 12 passed. The existing Starlette/httpx deprecation warning remains.
- TypeScript typecheck, ESLint and production build: passed.

## Browser, viewport and theme checklist

| Route / interaction | Desktop / laptop | Narrow mobile | Light / dark |
| --- | --- | --- | --- |
| `/analysis-jobs`, Quick Test, upload, job progress | Not visually verified | Not visually verified | Not visually verified |
| Results, boxes, wheel, pan, zoom, fit, actual size and expanded view | Not visually verified | Not visually verified | Not visually verified |
| Dataset Explorer and Image Library | Not visually verified | Not visually verified | Not visually verified |
| Saved result reopen and manual correction | Not visually verified in this pass | Not visually verified | Not visually verified |

The local app was started on port 3001 and the available in-app browser reached the administrator sign-in page. It was not authenticated; the owner's credentials were not requested or changed. A prior attempt to start a separate isolated browser-preview service was rejected as blocked by policy. No restriction was bypassed. No before/after browser screenshots were captured, and no emulated viewport is claimed. Visual box alignment, touch behavior, keyboard navigation, full-screen sizing, theme contrast and real browser page-scroll isolation remain owner acceptance checks despite the automated geometry and DOM coverage.

## Preservation and owner review

Existing SQLite databases, projects, original models, datasets, runs and saved results were preserved. No migration or backup was required. Isolated test image copies and engine job/result files were created under `storage/files/images/qa-prediction-refinement/` and `storage/files/engine-jobs/` and `storage/files/analysis/` for the generated QA job IDs; originals were not changed. The already-running AI engine was left running. The LocalVision development app was started on port 3001 for this work; port 3000 and unrelated processes were not modified. The existing process-per-job engine loads a model in each worker; separate CPU and CUDA checks completed, and no GPU memory-release measurement is claimed.

1. Start the engine with `npm run start:engine` if it is not running; open `http://localhost:3001` and sign in.
2. Open **Projects → Vehicle & Plate Comparison → Start Prediction**, choose a validated model and upload one or more images. Review the available classes and Advanced settings, then start prediction and open the result.
3. Move the pointer over the image and use the wheel; confirm the image and boxes zoom together while the surrounding page stays still. Move outside the canvas and confirm ordinary page scrolling. Test fit, actual size, reset, pan, keyboard controls and expanded view.
4. Open **Display options**, move fill opacity from 0% through 20% to 80%, and check labels, hover/selection and class filters. Refresh to confirm the setting resets. Try a portrait image and a landscape image.
5. Inspect OCR and association for a detected plate; retry or correct text manually after reading the crop. Save a Quick Test or open a saved batch result from Results, then reopen it.
6. Repeat on Dataset Explorer and Image Library, narrow and wide windows, and both themes. Verify old `/analysis-jobs` bookmarks. Report any visual, keyboard or touch issue.

Santu's archive is `ai/src/localvision_ai/incoming-datasets/santu.zip` and its 35 test images are in `storage/files/datasets/vehicle-comparison/santu.extracting/test/images/`. Esmeralda's archive is `ai/src/localvision_ai/incoming-datasets/esmeralda.zip` and its 90 test images are in `storage/files/datasets/vehicle-comparison/esmeralda/test/images/`.
