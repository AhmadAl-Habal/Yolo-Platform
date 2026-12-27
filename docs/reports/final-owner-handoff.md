# LocalVision AI — owner handoff

## Current status

The vehicle-and-plate **manual-review demo is prepared**, but its authenticated browser journey and Pop!_OS acceptance remain unverified. Real automatic OCR-to-record matching has not been demonstrated and must not be represented as reliable. The existing Santu and Esmeralda models are registered in **Vehicle & Plate Comparison**; both are `VALIDATED`, pass the local readiness check, and have separate validation and held-out test data, training curves, confusion matrices and precision–recall plots available to the Evaluation loader. Both completed 50 epochs. Their test sets are different, so their metrics are not a controlled comparison.

This pass started the existing Windows web and engine services on `127.0.0.1:3001` and `127.0.0.1:8000`. Engine health returned ready. Invalid credentials reached authentication from both `localhost:3001` and `127.0.0.1:3001` (401), while an unrelated origin was rejected (403). This was not a successful authentication test. Public registration remains disabled. The local ignored `.env` was set to `LOCALVISION_OCR_BACKEND=rapidocr`; it was already installed in this workstation's AI virtual environment. RapidOCR supplies an **unverified suggestion for manual review only**. The source default on a fresh installation is still Tesseract, also manual review only. The opt-in consensus mode is experimental, and produced no automatic candidates on 12 reviewed held-out crops; neither confidence nor two agreeing engines proves an identifier is correct.

The application now labels original OCR text as an unverified suggestion and explains that the configured OCR engine, not necessarily Tesseract, must be installed. Original detections and OCR observations remain separate from manual links and saved knowledge snapshots. Historical records were not changed. No migration was created or applied; `prisma migrate status` reports all seven migrations applied and the database current.

## Real evidence and limitations

The actual Santu CPU worker ran on the image below using the trusted existing checkpoint. It produced two detections, a plate-to-vehicle association, and RapidOCR output **`BBX 3499`** with score **0.9943**; the visible crop was reviewed in the earlier OCR investigation. This is a selected tuning example, not a measured accuracy claim. The worker continued after its initial two-minute polling window and later reported `completed`; its original status and artifacts remain under `storage/phase3-qa-c49292f9448a/files/engine-jobs/plate-rapid-e9b8d982eeae/`, and a recovered prediction copy is `storage/plate-ocr-evaluation/handoff-real-predictions.json`.

The isolated SQLite test `tests/real-rapidocr-persistence.test.ts` consumed that real output, used fictional records in two projects, confirmed that RapidOCR did not automatically link even at high confidence, manually matched the correct project's record, edited the source record, and reopened the saved historical snapshot in a fresh Node process. The test **mocks route authorization** and does not demonstrate an authenticated browser or a web-service restart. A previous separate real Tesseract/GLENIE manual-link test included an isolated web restart, as recorded in `vehicle-plate-dataset-comparison.md`. Fixture tests cover ambiguity, incorrect OCR, no match, association and project isolation. No fictional record was inserted into the owner's database by this handoff work.

The in-app browser reached the local sign-in page after redirect from Quick Test. It did not have an authenticated session. Therefore sign-in, project overview, prediction upload and progress, box alignment, wheel zoom, opacity, selected-object crop, OCR review, save/reopen, evaluation charts, responsive layouts and themes **were not verified visually in an authenticated browser during this pass**. A prior automatic approval review rejected launching a separate isolated browser-preview server as blocked by policy without a more specific reason; it was not bypassed. The actual Pop!_OS computer has not been tested. See `plate-ocr-and-automatic-match-report.md` for the OCR experiments and `phase-3-full-platform-qa.md` for earlier checks.

## Reproducible Windows demonstration

From `D:\Work\Projects\شبكات عصبونية`, start the services if not already running:

```powershell
npm.cmd run start:local
```

Open `http://127.0.0.1:3001` and sign in with the existing administrator account. The current ignored `.env` already selects review-only RapidOCR. On a fresh installation, follow `docs/installation.md`, install `ai/requirements/ocr-experimental.txt` into the AI virtual environment, set `LOCALVISION_OCR_BACKEND=rapidocr` in that machine's ignored `.env`, and restart services. OCR runs on CPU even when YOLO uses CUDA. A missing backend should be displayed as unavailable; the owner can still enter an identifier manually.

1. Open **Projects → Vehicle & Plate Comparison**. The ready model is **Vehicle & Plate — Santu — YOLO11n — 50 epochs**. It has plate class `license-plate` and vehicle class `vehicle`; those identifier settings were already present in the model configuration when checked. Its original checkpoint is `storage/files/runs/vehicle-santu-20261224T104413Z/weights/best.pt`, SHA-256 `5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e`.
2. To demonstrate the lookup, deliberately create a clearly labeled fictional record in this project: open **Knowledge Base**, choose **Vehicle & Plate Comparison**, then **Records → New record**. Use name `DEMO ONLY — fictional vehicle`, identifier `BBX 3499`, and a description such as `Fictional demonstration record; no real owner or vehicle identity is asserted.` Select **Create record**. This identifier was not present in the project when checked. If the project changes or it already exists, inspect it first; do not overwrite an owner's record. This action adds a demo record only when the owner explicitly performs it.
3. Open **Prediction → Quick Test**, select the Santu model and confirm the exact plate and vehicle class fields. Upload the existing real image:

   `D:\Work\Projects\شبكات عصبونية\storage\files\datasets\vehicle-comparison\santu.extracting\test\images\b5e7183b6a5abe6c_jpg.rf.6c20884c15ce05dff899a3f482647a6f.jpg`

   Its SHA-256 is `6752b183eba2b2cc853b903f25598f11609464a55c44d605f2c9dc1d812af9c9`. Select CPU or available CUDA, choose **Run Quick Test**, and wait for the real completion state. Exact detections and OCR may vary by environment; never present a guess as verified.
4. Select the license-plate bounding box in the viewer. Inspect its crop, class, detection score, OCR suggestion, OCR score and vehicle association. The known example previously read `BBX 3499`; visually verify it. In **Match a unique identifier**, type the reviewed value `BBX 3499` and select **Match identifier**. Confirm the displayed fictional record and that the link method is manual. If OCR differs, retain its original output and explicitly enter the reviewed correction; do not imply it was an automatic match.
5. Select **Save to Results**, then **Open saved result**. Reopen it later from **Results** and check that the image, original detections/OCR, reviewed identifier and historical fictional record snapshot are visible. In **Evaluation**, choose the model and separately inspect validation and held-out test. Complete the visual controls, dark/light and small-screen checks before presenting.

The Esmeralda checkpoint is `storage/files/runs/vehicle-esmeralda-20261224T105805Z/weights/best.pt`, SHA-256 `1b7b680bba206f118f333b4d67cd239a72781c07f0f8b68a21ab68a867e5e90f`; its exact classes are `License-plate`, `Car`, and `Motorcycle`. Its OCR behavior and image domain differ, so do not substitute it into this sample without testing.

## Move a trained model to Pop!_OS without retraining

1. On Windows, sign in and use **Model Registry → Santu → Portable package**. Record the trusted original checkpoint SHA-256 above independently. The package contains the checkpoint, class mapping and selected available evaluation data/plots; it is not the whole dataset, database, results, or every run artifact. Transfer the package over a private trusted channel, not GitHub.
2. On Pop!_OS install the application and CPU dependencies using `docs/installation.md`, create a local project and administrator, and start both services. Install the optional OCR requirements separately if RapidOCR suggestions are desired. Actual installation and CPU performance on the target hardware remain unverified.
3. In **Model Registry**, open **Import a portable LocalVision model package**, choose the destination project and ZIP, and import. The imported model starts **REGISTERED**, not trusted. Enter the independently recorded checkpoint SHA-256 and use **Validate checkpoint** with the running engine. Only validate a source you trust; loading PyTorch checkpoints can execute code. Confirm the ordered class mapping and set `license-plate` / `vehicle` under identifier settings for that imported model. Those OCR settings are not included in the portable package.
4. Copy the licensed source image above separately for the demo. To move the complete dataset and remaining run/evaluation artifacts, transfer their original archives and run directories separately, preserve the source attribution and image-level rights, and follow the registration and portability notes in `vehicle-plate-dataset-comparison.md`. Windows junctions are not portable Linux datasets; do not copy them as though they were the underlying files. No retraining is necessary. The two projects' database records and Knowledge Base entries must be recreated or migrated through an appropriate backup process; a model package alone does not transfer them.

## GitHub publication review

The working branch is `main` with extensive existing tracked modifications and untracked files; the index is empty. `package.json`, `package-lock.json`, `.env.example`, Prisma schema, core Python dependency definitions and four older migrations are tracked. Three required migrations are currently **untracked** and must be reviewed and included with the other required untracked source, scripts, tests and documentation before an owner-created commit:

- `prisma/migrations/20261221180000_platform_management/migration.sql`
- `prisma/migrations/20261222145557_knowledge_base_linking/migration.sql`
- `prisma/migrations/20261222150000_knowledge_model_class_map/migration.sql`

`.gitignore` effectively excludes the local `.env`, SQLite databases/backups, `storage` runtime content, datasets, uploads, model weights, `.venv`, `node_modules`, `.next`, logs and archives; `.env.example` and `storage/.gitkeep` remain included. A check of tracked files found no database, weight, archive or secret-environment file; `src/server/storage/service.ts` is application source. A limited pattern and size scan across 289 tracked/nonignored candidates found no files over 5 MiB or common database/model/archive extensions; credential-like matches were environment-generation instructions, interactive password prompts or fictional test fixtures. This is not a guarantee that no secrets are present. Review absolute workstation paths and sensitive information in historical reports before publishing, and confirm the existing GitHub repository's privacy setting independently.

In GitHub Desktop, select the existing repository and review **Changes**, including untracked migrations, `ai/requirements/ocr-experimental.txt`, application source and tests. Exclude any secret, personal data or large local artifact. When satisfied, the owner can create a commit and push to the intended **private** repository. No stage, commit, tag, remote modification or push was performed here. Git cannot protect local data that was already committed, so inspect the final file list before committing.

## Verification

- Full Vitest: **29 files, 72 tests passed**, including the previous real-output cases; the fresh recovered RapidOCR prediction also passed its focused isolated SQLite test. Full Python: **27 passed**, with one existing Starlette/httpx deprecation warning.
- ESLint, production build and standalone typecheck passed. The local services were stopped only for the build and restarted afterward. No dependency installation or training was performed during this handoff pass.
- Real Santu detection, OCR and manual database lookup were verified as described above. The visual browser workflow, successful sign-in, current-UI evaluation rendering, responsive/themes, Pop!_OS and automatic real OCR match remain pending.

## Owner checklist

1. Sign in and rehearse the manual-review demo above, including save/reopen, viewer controls, evaluation, light/dark and a narrow layout. Create only the clearly labeled fictional record if desired.
2. On Pop!_OS, install the CPU profile, transfer and validate the trusted model package, and run the same acceptance checks.
3. In GitHub Desktop, review the complete publication file list including the three migrations, verify repository privacy, then commit and push when satisfied.

## Earlier pre-sign-in acceptance checkpoint

The initial check found no TCP listener on ports 3000, 3001 or 8000. At the owner's explicit request, the normal repository launcher was started using the existing configuration: web port **3001**, local engine **127.0.0.1:8000**, and `localhost:3001` as the Better Auth URL. The engine health endpoint returned **HTTP 200, ready, API 1, engine 0.3.0** using the configured token; its value was not recorded. Port 3000 was not used. The in-app browser reached the sign-in page from Prediction but had no authenticated session. A previous automatic approval review rejected a separate isolated preview-server launch as blocked by policy without more detail; that isolated server was not started. To start the normal launcher later:

```powershell
cd 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run start:local
```

Keep that window open, then visit `http://localhost:3001` and sign in through the normal UI. Do not share the administrator password in chat. This command starts the configured web app and AI engine; it does not require stopping a different service on port 3000. If a port is already occupied, check which application owns it before starting.

**Status at that earlier checkpoint (superseded by the authenticated results below):** The sign-in page had been reached, but the authenticated browser checks had not yet been completed. The original disabled-button cause remains **not established**.

Focused automated checks passed **3 files / 7 tests**. These use mocked browser upload/job responses or previously saved real predictions with isolated fictional SQLite records and mocked route authorization. The selection test checks ten new images plus one explicitly selected library image while Advanced settings are collapsed; it is not a browser upload or live engine run. The saved real-output tests verify manual identifier matching and historical snapshot reopening in a fresh Node process. In the consensus fixture Tesseract was unreadable; the matching was manual, not demonstrated automatic OCR matching.

A fresh **standalone CPU** inference (outside the web app) used the locally trusted Santu checkpoint and the held-out image listed above. It detected a vehicle (confidence **0.946**) and plate (**0.861**); RapidOCR read **`BBX 3499`** (confidence **0.994**), consistent with a visual review of that image, and the spatial association selected the vehicle. Its reported inference duration was **10.11 seconds**, excluding initial model setup. The output and annotated image were written to an isolated temporary directory under `C:\Users\Qualiflow\AppData\Local\Temp\localvision-owner-acceptance-e8048ba75e\inference-20261226T215831Z-b3fd6750\`. A focused test consumed this new output with an added fictional image ID, used two isolated SQLite projects and fictional records, manually matched the project-scoped record, edited the source record, and reopened its saved historical snapshot in a fresh Node process (**1 test passed**). Route authorization was mocked. This is real detection and OCR followed by an isolated manual database test, not a live authenticated web flow or evidence of automatic matching reliability.

### Publication recheck

The index has no staged changes. `.env`, a representative SQLite path, the Python virtual environment, dataset archive and model checkpoint paths were confirmed ignored. `package-lock.json`, Prisma schema, `.env.example` and core `ai/requirements/{app,cpu,cuda}.txt` are tracked; `ai/requirements/ocr-experimental.txt` and the three migration directories listed above remain untracked and require review for inclusion. A limited scan of **332 tracked/nonignored candidates** found no file over 5 MiB, common database/model/archive extension, or a narrow set of private-key/token patterns. This is not a comprehensive secret review.

The scan found workstation-specific path references in `README.md`, `README-INSTALLATION.md`, and reports `complete-platform-management-report.md`, `final-owner-handoff.md`, `interactive-vision-studio-report.md`, `current-project-full-audit.md`, `phase-1-recovery-report.md`, `phase-2-real-ai-report.md`, and `phase-3-ai-integration-report.md`. Review these for personal information and portability before publication. Repository privacy was not verified. In GitHub Desktop, select this repository, inspect all Changes and untracked source, tests, documentation, OCR requirements and migrations, confirm that local artifacts and secrets are absent, verify the destination repository is private, then commit and push only when satisfied. No staging, commit or push was performed here.

## Authenticated browser acceptance follow-up

The owner signed in through the normal UI. Both the web app and engine were running, and the UI showed engine version 0.3.0 connected. On desktop, Prediction was tested with project `Vehicle & Plate Comparison`, the ready Santu model, ten files selected once, no library selection, and Advanced settings collapsed. **Start Prediction was enabled**, so the owner's earlier disabled-button root cause was not reproduced or established. The upload reported **5 added and 5 existing images reused**. The ten selected library entries after upload matched the ten chosen files and unrelated entries stayed unchecked. The CUDA job completed and its automatically saved result showed **10 images, 26 detections, 45.95 seconds** of processing; it was opened, navigated away from, and reopened from Results. The result is `/results/cmy4yv3qg000dw1wkp3fpa4tw` on the local instance.

The selected image filenames, all from the Santu held-out test split, were:

```text
b15d6c0bdf90226d_jpg.rf.c9528eddd81ff2541b63e9d5898f9387.jpg
b193070a9c45b5ab_jpg.rf.1ba6106b2c36ff21cf4f8643d2c4c0e3.jpg
b1a50a3824887ee2_jpg.rf.e79deae475d45cbadffa1eff5af02e9e.jpg
b25d7d2cb7abf86b_jpg.rf.6b3f653c14f01bdd06ae1a190b79d12b.jpg
b32671b7cc279583_jpg.rf.4057d411f436aa1b6dbb8de29da986b3.jpg
b3b61da98e22cd4a_jpg.rf.5713ba2b7446374651da7b09c59db21d.jpg
b5e7183b6a5abe6c_jpg.rf.6c20884c15ce05dff899a3f482647a6f.jpg
b6580dec5ada277d_jpg.rf.d6de13cb94112a32482c56fdb5b1df51.jpg
b6e55f97085c3732_jpg.rf.2460a5ae88aec23d51bf18bea6bfaa7e.jpg
b6ecda23586a6ba5_jpg.rf.fe4edbe1af53b1a3eff9362d264180b7.jpg
```

A second browser job selected the already available `b5e7183b6a5abe6c_jpg.rf.6c20884c15ce05dff899a3f482647a6f.jpg` explicitly from the library and the new disk file `bf2f25f3ed9ff4d5_jpg.rf.552551b8eb0f7a8b67948d52e0203a1d.jpg`. Before submission the UI showed **1 new and 1 library** selection; it reported one added upload. Its completed CUDA result showed exactly those **2 images and 5 detections**, with **14.88 seconds** processing, at `/results/cmy4z2b2g001zw1wk4z6x2in9`.

In the first live result the Santu model displayed the vehicle and plate boxes on the expected image; selecting the plate showed detection confidence **86.8%**, RapidOCR suggestion `BBX 3499` at **97%**, and an associated vehicle. The image was visually reviewed; the Tesseract cross-check was not run and no automatic record match was made. In the second newly created test result, the deliberately fictional identifier `DEMO-NO-MATCH-2026` was entered through manual lookup. The UI showed **unmatched**, and after reload retained that manually entered value and the unchanged original OCR suggestion. No fictional Knowledge Base record was added to the owner's database. A separate isolated SQLite test using fresh standalone real YOLO/RapidOCR output verified a successful **manual** project-scoped fictional record match and historical snapshot reopening; authorization was mocked. Automatic OCR matching reliability remains unproven.

Desktop authenticated pages inspected: Prediction, Results and the result viewer, Training Jobs, Evaluation, Model Registry, and Knowledge Base. English and Arabic page bodies were observed across these routes; Arabic persisted through navigation and reload. The Evaluation, Knowledge Base and viewer were visually inspected in Arabic RTL, including a **390 × 844** mobile viewport; English Prediction was inspected at the same mobile size. Light and dark themes were checked, but not every route at every viewport/theme combination. In the Arabic mobile viewer, zoom changed **33% to 41%**, next/previous navigation moved **1 → 2 → 1**, bounding boxes aligned with the visible image, and the opacity keyboard control changed **20% to 15%**. The original desktop viewport, English language and light theme were restored.

Two directly observed Arabic gaps were fixed and rechecked: the shared Sign out label and the Model Registry's generated imported-experiment origin and pretrained initialization values. Only known machine values are translated; owner-supplied names and class labels are retained. Remaining visible English includes stored/generated job titles such as `Prediction · ...` in Arabic Results/Training history, and browser-native `Choose File` / date-picker labels. The Arabic interface also intentionally displays its existing partial-translation notice; full route-by-route visual or accessibility acceptance and the actual Pop!_OS machine remain unverified.

After these source changes, **typecheck, ESLint and the production build passed**, as did the focused language/model/Prediction tests (**3 files / 14 tests**). The installed Next.js documentation states that development output uses `.next/dev`, allowing the production build to run concurrently; the existing local launcher remained running, and engine health was still **HTTP 200 / ready** afterward. The earlier full suite result in the bilingual report predates these final two label fixes; a new full suite was not run in this browser acceptance pass.

This browser acceptance intentionally created two prediction jobs/results, added six images to the existing vehicle-project library (five in the first batch and one in the second; five first-batch uploads reused existing images), and saved one fictional unmatched review entry on the second new result. No existing result, database record or historical log was deleted or reset. No training, staging, commit or push was performed. The three untracked Prisma migrations and `ai/requirements/ocr-experimental.txt` remain for publication review as described above.
