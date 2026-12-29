# Owner acceptance checklist for proposed v1.0.0

Perform the Windows checks in the installed local application with the trusted Construction PPE bundle. Repeat the indicated CPU and persistence checks on the actual Pop!_OS workstation. Mark a check complete only when the observed behavior matches the expectation; record the failing page, action, time, and screenshot otherwise. This checklist does not authorize new training or deletion of owner data.

## Windows: access and core navigation

- [ ] Start `npm.cmd run start:local`; open `http://localhost:3000/sign-in`. Valid administrator credentials open Dashboard; an invalid password displays a safe error and does not sign in. Public sign-up is unavailable.
- [ ] Reload Dashboard and reopen it after closing the tab. The session persists until sign-out or expiry. Sign out and confirm protected pages and API routes require authentication.
- [ ] Visit with `localhost` and `127.0.0.1` on the configured web port. Both work with the local trusted-origin setting; a different origin cannot submit a protected mutation.
- [ ] Dashboard counts match current projects/datasets/models/jobs; System Status shows actual engine, database, storage, and hardware availability. Stop the engine briefly and confirm an unavailable state, then restart it.
- [ ] Check desktop, laptop and mobile widths in light and dark themes. Navigation reaches every module, mobile menu closes after selection, controls remain readable, and no horizontal page overflow appears. Check keyboard focus and tooltip access.

## Projects, datasets, classes, and images

- [ ] Create a disposable project with a unique name, including an Arabic display name if relevant. Slug is valid, required-field errors are readable, duplicate slug is reported, and submitted values survive an error. Edit, archive, and restore it.
- [ ] Inspect the existing demo project overview. Suggested action and counts reflect real records; contextual links open the correct project dataset, model, training and result pages. Do not delete a populated project.
- [ ] Import a small valid YOLO ZIP into the disposable project. Roboflow `../train/images` and `../valid/images` normalize only when those folders exist inside the ZIP. Dataset becomes READY with correct class order, split counts, labels and Ground Truth boxes. A newly imported original ZIP downloads successfully.
- [ ] Try a harmless malformed or missing-split ZIP. It is rejected or recorded INVALID with a clear reason and is never offered for training. Do not use a malicious archive on the owner's live project.
- [ ] Browse/paginate Dataset Explorer and expand an image. Zoom, pan, filter and class colors align with Ground Truth. Metadata and license are accurate. Older versions without a retained original ZIP explain that download is unavailable.
- [ ] Rename/recolor a disposable class where dependency rules permit it. Colors persist after reload and match dataset/result overlays; trained model indices and YOLO mappings remain stable.
- [ ] Review the [V1 optional-feature and training checks](reports/v1-owner-review.md#owner-acceptance).
- [ ] Enable Image Sources in Settings and create an image source, then upload one and multiple images, including a Unicode filename. Preview/search/paginate the library. Invalid and duplicate uploads have clear feedback. Confirm any archive/delete action protects referenced images.

## Models, training, and evaluation

- [ ] Available Architectures shows installed weights. Model Registry distinguishes unverified imported models, validated models and models ready for inference. An unverified checkpoint does not appear in Quick Test or Analysis Jobs. Rename a disposable model and confirm the name appears throughout the UI.
- [ ] Inspect the Architecture selector and Available Architectures. Check progress and retry or cancel when a download is needed. Avoid a new download unless needed for acceptance. Portable package export/import requires a separately recorded source checksum and engine validation before use.
- [ ] Check Balanced Training, official weights and available CUDA or CPU. Change to CPU-Compatible and back, then override the device. Confirm Start training runs preflight automatically, blocks invalid inputs and creates only one job on success. Check effective settings, cancellation, failure presentation and the dedicated resume link in job details.
- [ ] In both languages check the recorded-epoch readouts, individual best values, gap handling and original CSV download. Confirm the absence of threshold inputs in Prediction and Quick Test and review OCR selections after reloading a QA model.
- [ ] Evaluation shows the 50-epoch Construction PPE model and actual training duration. Validation and held-out test KPI cards remain separate; per-class results, confusion matrix, PR curve and training history load. Missing values say unavailable. Compare only compatible models/dataset splits.

## Inference, Results, and Knowledge Base

- [ ] With **Settings → Optional Features → Knowledge Base Integration** off, check desktop and mobile navigation, a project and a direct `/knowledge-base` bookmark. The bookmark should offer Settings. Inspect a saved plate, retry OCR and verify the reading without any record controls or owner details.
- [ ] Enable the switch, reload, and check that the configured fields and reviewed records reappear. Run the following matching and export checks with it enabled. Disable it again in a second tab and verify that the current inspector, including in Arabic and dark mode, keeps the crop and OCR while removing all record details.

- [ ] Run Quick Test using the trusted model and one real image. Original image and interactive colored boxes show class/confidence/coordinates. Selection, filter, zoom, pan, fullscreen, and Knowledge Base inspector work. Save once, reopen from Results, and confirm unsaved temporary data is eligible for cleanup without deleting saved results.
- [ ] Run a two-image Analysis Job with CPU or CUDA as appropriate. Progress reaches a terminal state; the saved result has the actual 2 images, detections and durations. Cancel a disposable queued/running job and verify its terminal state. Failed jobs stay in Analysis Jobs and do not inflate the saved Results list.
- [ ] Open saved Results after stopping and restarting both services. Original and annotated images, boxes, class colors, selected detection, counts, and stored predictions remain available. Download JSON, prediction CSV and knowledge CSV; open each and check rows, escaping, and no invented detections.
- [ ] Create/edit/search a disposable Knowledge Base record, preview a CSV import, and export CSV. General class information is labeled as a category association. Manual identifier matching is separate from AI prediction, and ambiguous/missing identifiers are reported. Save a result snapshot, edit the record, and confirm the historical snapshot is unchanged unless explicitly refreshed. Cross-project records do not appear in another project's result.
- [ ] Settings and System Status reveal no auth secret, engine token, database credentials or sensitive absolute paths. Offline states and errors are readable.

## Pop!_OS target machine

- [ ] Follow [installation.md](installation.md) in `~/Projects/Yolo-Platform` or the chosen clone path. `torch.cuda.is_available()` is `False`; both local services start and System Status shows CPU.
- [ ] Transfer the documented licensed dataset ZIP and run bundle, verify both SHA-256 values, run `npm run import:phase2`, and inspect the READY dataset, 12 classes, 50-epoch model, and separate evaluation splits. No retraining occurs.
- [ ] Run Quick Test and a two-image CPU batch using the transferred trusted model. Record measured inference latency on this Intel workstation; compare output classes/counts with Windows without requiring bitwise-identical confidences.
- [ ] Save/reopen/export a result, restart the application, and confirm administrator, project, dataset, model, Knowledge Base and results persist. Pull a source update only after a consistent SQLite backup; confirm ignored local files remain intact.

**Acceptance decision:** The owner should record pass/fail for each section and approve publication only after the required target-machine and visual checks pass. Do not label v1.0.0 fully accepted based on Windows automation alone.
