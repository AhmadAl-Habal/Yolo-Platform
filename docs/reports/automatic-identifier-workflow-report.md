# Automatic identifier workflow: implementation and remaining verification

## Status

Quick Test and Analysis Jobs now accept optional exact plate and vehicle class names for the selected model. The API validates both names against that model's class mapping. Settings can now be saved in the selected model's existing JSON notes and are also copied into each job. Other JSON notes are retained; non-JSON legacy notes are rejected rather than overwritten. The authenticated Python worker crops each configured plate box, invokes local Tesseract, stores the original OCR text and confidence separately from detection confidence, and uses 80% plate-area overlap to associate exactly one vehicle. No vehicle or multiple qualifying vehicles yields an unmatched or ambiguous association. Original detection records remain unchanged.

For recognized text with mean OCR confidence at least 0.70, the existing Knowledge Base logic performs an exact, project-scoped lookup using its existing NFKC/trim/case-insensitive key. The threshold is a review rule, not a guarantee. The result inspector shows OCR status and confidence, plate crop, association, database match, and the existing manual identifier correction controls. A separate manual association action records a selected vehicle detection alongside the automatic observation. OCR retry re-crops the authorized stored image, records the retry separately and leaves the original OCR observation unchanged; the user can enter the retry text in the existing identifier correction control. Completed batch jobs and saved Quick Tests preserve observations in job result JSON and matched knowledge snapshots in the existing KnowledgeDetectionLink table. Automatic OCR matches are labeled separately from manual identifier lookup. These changes require no schema migration or backup.

## Important limits

The workflow has **not been verified end to end with a real plate detector**. Tesseract 5.4.0 was installed from UB-Mannheim using winget, with installer hash verified by winget. English and OSD language data are installed. Its actual executable path is configured in the ignored local `.env`. The local model manifests checked in this session contain Construction PPE/forklift or fruit classes, not both vehicle and plate classes. The current PPE checkpoint is not evidence of plate detection. The Tesseract installer was downloaded and installed; no detector weights or dataset were downloaded, and no training was run.

Normalization uses the existing project-independent exact key; configurable normalization rules are not exposed. There is no real-data accuracy measurement or Arabic plate support claim. Fixture tests connect real Tesseract and synthetic detection boxes to isolated SQLite lookup, correction and a new backend process reopening the saved snapshot; they do not submit a real YOLO job or restart the web service. Browser verification covered model settings save and reload on an isolated database, not the complete result viewer. Actual Pop!_OS execution is pending. These gaps prevent describing the real vehicle workflow as verified or ready for the academic demonstration.

The association is geometric, not an identity model. An OCR match identifies a record, not a real owner; use fictional demonstration records. Inspect low-confidence OCR, overlaps, multi-vehicle scenes and changed results manually. Tesseract's confidence is not a probability that the database match is correct. Only the English OCR language is currently passed to Tesseract; the adapter uses CPU even when YOLO uses CUDA.

## OCR installation and engine configuration

[Tesseract](https://github.com/tesseract-ocr/tesseract) is Apache 2.0. Follow its [Windows and Linux installation guide](https://tesseract-ocr.github.io/tessdoc/Installation.html), including English `eng.traineddata`. On Pop!_OS, after reviewing your package sources:

```bash
sudo apt update
sudo apt install tesseract-ocr tesseract-ocr-eng
tesseract --version
tesseract --list-langs
```

On Windows use the winget command above, or follow the upstream Windows guide. Either put its executable on PATH or set the following in the ignored local `.env` to the actual location, then restart both services:

```dotenv
LOCALVISION_TESSERACT="C:/Program Files/Tesseract-OCR/tesseract.exe"
```

For Pop!_OS set `LOCALVISION_TESSERACT="/usr/bin/tesseract"` if needed. From the repository, start Windows with `npm.cmd run start:local`, or Pop!_OS with `npm run start:local`. An unavailable executable or language returns an unavailable status; no shell command is constructed from image or user input. Do not add secrets or paths to source control.

## Suitable detector and demo

Obtain or train a licensed trusted YOLO detection model whose class mapping includes both vehicle and license plate. A YOLO ZIP can use `data.yaml` with class names `vehicle` and `license_plate`, and `images/train`, `images/val`, `images/test` with corresponding `labels` directories. Confirm class indices, labeling quality, source license and independent splits. Import via Datasets, then use Training Jobs preflight on the Windows CUDA machine or import and validate a trusted portable model with its independently verified source SHA-256. Choose exact model class names in Quick Test or Analysis Jobs. Create fictional owner and vehicle fields and records with identifiers in the project Knowledge Base. No universal training duration can be estimated without the selected dataset; start with the existing 640 px, batch 8, two-worker CUDA baseline and adjust after preflight.

## Verification in this session (latest)

- Windows `winget install --id UB-Mannheim.TesseractOCR --exact --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity` installed Tesseract v5.4.0.20240606; `--list-langs` returned `eng` and `osd`. User-scope installation was unavailable, and the standard silent installation succeeded.
- A locally generated fictional plate image containing `ABC1234`, processed by real Tesseract using fixture vehicle/plate boxes, returned `ABC1234`, OCR confidence 0.89366188 and association to the fixture vehicle. This is real OCR, not a real YOLO detection.
- An isolated SQLite fixture invokes real Tesseract when `LOCALVISION_TESSERACT` is supplied, tests project-scoped lookup, preserved record snapshot after edits, manual identifier and association changes, mocked retry persistence, and reopening from a fresh backend process. Authentication is mocked in this fixture; token enforcement for the Python OCR endpoint has a separate test. The test uses only synthetic data.
- A focused browser check signed in to a previously isolated clone, saved arbitrary existing PPE class names as test settings, reloaded them, and cleared the settings. The PPE model was not used as a plate detector.
- Full Python suite: 23 passed with one existing Starlette/httpx deprecation warning. Full Vitest: 50 passed in 19 files. Typecheck, ESLint and production build passed. No schema migration was created or applied.

## Earlier verification

- Python full suite: 21 passed, one upstream Starlette/httpx deprecation warning. Five identifier tests use synthetic images, boxes and mocked OCR, including overlapping/multiple vehicle and unavailable OCR cases.
- Focused Vitest: 7 passed across identifier and existing knowledge tests, using mocked project-scoped lookups, fictional records and a simulated snapshot. These are not a complete end-to-end persistence test.
- Typecheck, ESLint and production build passed; lint was rerun after the final viewer wording change.
- Existing manual correction, project isolation, CSV and historical result tests provide additional prior coverage; owner acceptance must verify the new combined workflow.

## Owner acceptance after obtaining prerequisites

1. On this Windows workstation Tesseract is already installed and configured. From PowerShell in the repository run `npm.cmd run start:local`; open `http://localhost:3000/sign-in`. On another machine, install it and verify `tesseract --version` and `tesseract --list-langs`.
2. Register a validated detector with vehicle and plate classes and make fictional Knowledge Base records whose identifiers match visible test plates.
3. In Quick Test, enter both exact class names and upload a licensed test image. Verify the original image, plate crop, separate detector/OCR confidences, spatial association and match status. Exercise missing OCR, unreadable text, low confidence, unknown identifiers and multiple overlapping vehicles.
4. Correct the identifier and vehicle association, save, restart, and reopen the result. Confirm the automatic observation, manual correction and historical record snapshot remain distinct. Repeat with a two-image Analysis Job.
5. Repeat CPU inference and persistence checks on the actual Pop!_OS workstation; record real accuracy and latency there. Test visual behavior in both themes and narrow layouts.
