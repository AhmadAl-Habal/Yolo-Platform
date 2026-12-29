# LocalVision AI V1 · Local Edition

LocalVision AI runs object detection on your workstation. Next.js manages projects, datasets, model validation, authentication and saved results. A local FastAPI engine runs YOLO training, evaluation, inference and optional OCR. Public registration is disabled.

**Choose your starting point**

| Task | Instructions |
| --- | --- |
| Already running on Pop!_OS | [Back up, fast-forward, verify and restart](docs/reports/v1-0-0-release-readiness.md#existing-pop_os-update) |
| New workstation | [Windows PowerShell](docs/installation.md#fresh-windows-installation) · [Pop!_OS Bash](docs/installation.md#fresh-pop_os-installation) |
| Existing Windows installation | [Update without replacing local data](docs/installation.md#update-an-existing-installation) |
| Hardware or text recognition | [CPU and CUDA](docs/installation.md#switch-or-verify-pytorch-on-an-existing-machine) · [Tesseract and RapidOCR](docs/installation.md#vehicle-ocr-on-an-existing-workstation) |
| Move an experiment or demo | [Private transfer](docs/installation.md#private-transfer) · [Construction PPE bundle](#transfer-and-register-the-completed-50-epoch-experiment) |
| Publish v1.0.0 | [Release notes](docs/release-notes-v1.0.0-proposed.md) · [Release checks and owner steps](docs/reports/v1-0-0-release-readiness.md) |

## Start a configured installation

From the clone root run **`npm.cmd run start:local`** in Windows PowerShell or **`npm run start:local`** in Pop!_OS Bash. Open [http://localhost:3000/sign-in](http://localhost:3000/sign-in) or the port configured by `WEB_PORT` and `BETTER_AUTH_URL`. Finish jobs and press **Ctrl+C** in the launcher terminal to stop both services.

The combined launcher uses `ai/.venv` and binds to loopback. It runs Next.js in local development mode and starts the engine on port 8000 by default. A production build is a release check. `npm start` alone starts only the web server and production authentication expects secure cookies. Keep `.env`, local data and model weights private on each workstation.

### Accepted Arabic documentation

- دليل المستخدم — [PDF](docs/manual/LocalVision_AI_V1_User_Manual_AR.pdf) · [HTML source](docs/manual/LocalVision_AI_V1_User_Manual_AR.html)
- التقرير التقني والعلمي — [PDF](docs/technical-report/LocalVision_AI_V1_Technical_Scientific_Report_AR.pdf) · [HTML source](docs/technical-report/LocalVision_AI_V1_Technical_Scientific_Report_AR.html)

Open the HTML files from the clone in a local browser. Keep the entire `docs/manual/assets/screenshots/` folder next to the manual in its original relative location. The technical report contains its own figures. Use the PDFs for standalone reading. Historical reports document earlier builds. Use the current installation guide for commands.

## Optional features in V1

In **Settings → Optional Features**, each switch starts off and applies independently in the current browser. Existing preferences survive the update.

- **Enable Storage Diagnostics** reveals a read-only scan in System Status. Disk capacity stays visible. Open Storage usage for counts without scanning references.
- **Show Original Training Artifacts** offers expandable, downloadable saved curves where available. Interactive charts, confusion and Precision–Recall plots, and original CSV downloads remain available independently.
- **Enable Image Sources** shows source management, library upload choices, filters and source metadata. Hiding the controls preserves existing relationships.
- **Knowledge Base Integration** restores optional record matching as described below.

These preferences use site storage and control visibility only. They do not revoke API access or remove data.

### Knowledge Base integration

**Off by default.** For the computer vision demo, leave it off. Configure OCR in Model Registry and use Prediction or Quick Test to see the crop, text, OCR engine and confidence. Retry OCR and save or reopen Results in either mode.

For record matching, turn on **Settings → Optional Features → Knowledge Base Integration** (الإعدادات ← الميزات الاختيارية ← الربط مع قاعدة المعرفة). This takes effect immediately in this browser, including other tabs on the same site. Use the same host and port after restarting. A new browser, a different site address or cleared site storage starts with integration off.

Disabling it hides record controls, project links and historical matches. It keeps records, fields, links and OCR settings intact. The switch only changes the frontend. Authenticated APIs and server processing keep their existing permissions and behavior.

## Vehicle and plate review

Open **Model Registry → License Plate Recognition (OCR)** on a compatible validated model. Save the plate and vehicle roles. For the optional record demo, enable the integration in Settings, then follow the model’s **Knowledge Base** link and verify the displayed project. In a new project, **Fields → Apply Vehicle Registry template** adds the seven owner and vehicle fields. Use the record identifier for the plate. A new installation has no vehicle records.

In **Prediction** or **Quick Test**, select the model and image. With integration on, readable plates prefill the inspector and search the current project. Compare the plate crop, vehicle and suggested record, correct the text if needed, then choose **Confirm record link**. In Quick Test choose **Save to Results**. Saved links retain the reviewed details. A single OCR engine can suggest a record. Automatic links still require the stricter consensus and association checks.

- [Windows pickup demonstration and verified results](docs/reports/owner-ocr-knowledge-base-refinement-report.md)
- [Private demonstration transfer and checksums](docs/reports/github-and-popos-update-readiness.md#transfer-the-demonstration-privately)

**License Plate Recognition (OCR)** uses a trusted vehicle and plate detector and the locally configured OCR engine. Check the suggested plate and vehicle classes against the model labels. Toggle recognition and choose **Save model settings** to persist the choice for that model. Keep each class in one role. Ambiguous mappings need review. Unrelated models have no OCR panel. Check every plate against the original image before linking it to a record. A detector score or an OCR suggestion alone cannot verify identity.

## Language and vehicle records

Use the language selector on sign-in or in the header to switch English and Arabic. The choice is stored in a local browser cookie, independently of the theme. Arabic uses right-to-left layout. See [bilingual coverage](docs/reports/bilingual-product-refinement-report.md) for the route checklist. Project names, identifiers, uploaded filenames and stored records are not translated.

Each project has a separate Knowledge Base. The [prepared pickup example](docs/reports/owner-ocr-knowledge-base-refinement-report.md) shows automatic candidate lookup followed by a reviewed record link. This example does not establish the reliability of unattended matching. A fresh clone has no local demo records.

Windows and Pop!_OS x86-64 use the same explicit `cpu` and `cuda` profiles. Start in the repository root. Each workstation keeps its own `.env`, SQLite database, Python virtual environment and `storage/files`. Pop!_OS hardware acceptance is pending.

## Academic demonstration

The [academic demo guide](docs/academic-demo-guide.md) gives 5, 10, and 20 minute presentation sequences and an optional second-domain workflow. After importing the verified Construction PPE experiment with `npm run import:phase2`, preview the demo setup with `npm run demo:setup`. Run `npm run demo:setup -- --apply` **only when you choose to create** the separate `Construction PPE Academic Demo` project in the current local database. Repeating the command reuses its project, dataset, model, class records, Knowledge Base records, and example images. It verifies the original 50-epoch checkpoint and evaluation first, shares the already imported dataset and evaluation artifacts, and links or copies only a small checkpoint and two held-out example images. It never trains or downloads data. See the guide for Windows/Pop!_OS commands, transfer requirements, and the distinction between held-out images and new external photographs.

## Architecture and Training Studio

In **Training Jobs** select an **Architecture**. For missing official weights, **Install weights** beside the selector opens **Available Architectures** at the selected card. Use the card’s install button to start the download. Installing weights preserves the form and rechecks readiness. Only **Start training** requests a job.

The catalog lists official YOLO11n/s/m/l/x detection weights separately from project models. Published COCO validation mAP and parameter/FLOP counts describe the reference benchmark. Watch measured byte progress and retry or cancel if needed. Files are cached under the ignored `storage/files/base-models/` directory. A previously identified local `yolo11n.pt` is usable on the Windows workstation without another download. Its recorded SHA-256 identifies the local artifact, while the official release does not publish a digest. Managed weights can be removed when no training job is using them. Offline training can reuse installed weights.

Select a project, a ready dataset and a training name. The default uses YOLO11n and official pretrained weights. Verified CUDA is preferred when available. At up to 4 GiB, **Low Memory** is selected automatically (2 GiB uses 320 px and batch 1, 4 GiB uses 416 px and batch 2). Other devices retain **Balanced Training** (50 epochs). **Quick Smoke Test** runs one epoch with smaller settings on limited GPUs. **Extended Training** starts at 100 epochs. **CPU-Compatible** starts on CPU with 20 epochs. You can still select architecture, preset, device and epochs. Smaller inputs can reduce plate recall.

Choose **Start training** once. The server checks the data, weights, hardware and configuration before creating a job. **Fine-tune using this model** starts a new run from the selected trusted checkpoint. **Resume interrupted run** keeps the original dataset, architecture, device, epoch target and optimizer state when the checkpoint permits. **Duplicate settings** copies a saved configuration. The API still accepts scratch initialization and advanced settings.

In **Training History**, read completed and configured epochs on each card. **Inspect logs** opens the job’s own output inline. **More actions** groups secondary actions. **View details** opens the live monitor, where the worker log is initially collapsed. The nine-field configuration summary uses recorded values, including resolved optimizer settings where available. Full metadata remains under technical details.

### Prediction and training measurements

Use **Prediction** for automatically saved single or batch results. New images are included immediately. Choose library images only if you also want to process them. **Quick Test** uses one temporary image and offers **Save to Results**. Both show device selection and use confidence 0.25 and NMS IoU 0.45 by default. The API also accepts explicit thresholds. Use **Export YOLO dataset** for prediction labels. Review the generated boxes and class mappings before using them for training. Keep held-out images separate.

Open **Evaluation → Training History** or a training job. Hover, tap or move the range control with arrow keys to see the recorded epoch and values. Losses use their original scale. Validation scores use percentages. Each best value is specific to a metric. Validation and held-out test cards report separate evaluations. Select **Download original results.csv** for the exact run artifact where available. See the [owner acceptance report](docs/reports/owner-acceptance-refinement-report.md) for metric definitions, evidence and manual checks.

Base weights stay outside Git. Install them explicitly on the target workstation only if needed. A trained model package is sufficient for inference after validation.

## Transfer and register the completed 50-epoch experiment

After installation on the second computer, copy these existing files by removable drive or private transfer into the **same relative paths** in the clone. Keep filenames and directories exactly as shown. Do not put the bundle in Git. The ZIP contains the 800/100/100 image splits, labels, 12-class mapping, and CC BY 4.0 license. The manifest contains the model class mapping and checkpoint checksum. The Evaluation page uses the JSON files and three plot images.

| Relative path under `storage/files` | Purpose |
| --- | --- |
| `datasets/construction-ppe-v1-import.zip` | Licensed YOLO dataset package |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/run.json` | Completed 50-epoch run metadata |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/manifest.json` | Checkpoint hash and class mapping |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt` | Trained YOLO11n model |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-val/evaluation.json` | Validation metrics |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/evaluation-test/evaluation.json` | Independent test metrics |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/results.png` | Training curves |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/confusion_matrix.png` | Confusion matrix |
| `runs/yolo11n-20261220T010343Z-a5f66c2a/BoxPR_curve.png` | Precision-recall curve |

Check SHA-256 before importing. The expected ZIP hash is `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`; the expected `best.pt` hash is `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`.

```powershell
# Windows, from the destination clone:
Get-FileHash 'storage\files\datasets\construction-ppe-v1-import.zip' -Algorithm SHA256
Get-FileHash 'storage\files\runs\yolo11n-20261220T010343Z-a5f66c2a\weights\best.pt' -Algorithm SHA256
npm.cmd run import:phase2
```

```bash
# Pop!_OS, from the destination clone:
sha256sum storage/files/datasets/construction-ppe-v1-import.zip
sha256sum storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a/weights/best.pt
npm run import:phase2
```

`import:phase2` verifies the checkpoint hash and completed run, imports the dataset, and registers the model in the destination's local SQLite database. It writes destination-local model and dataset paths. Historical run JSON retains Windows provenance paths, which are not used for Linux inference. The command does not retrain or transfer the old database. It can be rerun without duplicate dataset or model records. Retain the source dataset's license and attribution when transferring it.

## Pull updates without replacing local data

Stop both services and back up the existing database, configuration and files **before** updating. Use the [Windows update guide](docs/installation.md#update-an-existing-installation) or the [guarded Pop!_OS procedure](docs/reports/v1-0-0-release-readiness.md#existing-pop_os-update). Keep the selected PyTorch profile. Do not run fresh-install or administrator creation commands on an existing installation.

## Manual acceptance checklist

- [ ] Sign in as the administrator; open Dashboard and System Status, and confirm the AI engine is ready.
- [ ] Import and preview a dataset; confirm split counts, images, labels, and class names.
- [ ] Register the transferred 50-epoch model; inspect validation and independent test metrics and plots in Evaluation.
- [ ] Run inference on one image and a batch; check boxes, class names, confidence, object counts, and saved JSON predictions.
- [ ] Reopen saved results and annotated images.
- [ ] Check the Low Memory preset and inspect saved training history without launching training.
- [ ] Restart the application; confirm the administrator, projects, datasets, models, and results persist.
- [ ] On Pop!_OS, select CPU and run inference with the transferred model; record the actual device and latency there.

## Checks and limits

`npm run typecheck`, `npm run lint`, `npm test`, and `ai/.venv/bin/python -m pytest ai/tests` check code on Linux; use `npm.cmd` and `ai\.venv\Scripts\python.exe` on Windows. The combined launcher binds both services to loopback. ONNX and OpenVINO are not part of this delivery. Model inference on Pop!_OS must be measured by the owner; Windows CPU results do not establish Linux performance.

The **Quick Test Model** action in Model Registry uses a trusted validated checkpoint and one image without creating a batch manually. Its result remains temporary until you select **Save to Results**. Dataset Explorer browses read-only Ground Truth labels; Results browses saved model predictions. See the [accepted manual verification](docs/manual/quality-verification.md) for the authenticated checks.

## Platform management and portable model packages

The Projects, Datasets, Classes, Model Registry, Image Library, Training/Prediction Jobs, Results, and System Status pages now include management actions. Archive preserves records and files. Permanent deletion is explicitly confirmed and blocked when historical dependencies exist. System Status shows a **dry-run** missing-artifact and potential-orphan preview; it never deletes files. New dataset uploads retain their exact original ZIP for authorized download. Earlier imports did not save the original ZIP, so their download link reports that it is unavailable; extracted data remains intact.

To move one trusted trained model without its entire dataset, use **Portable package** in Model Registry on the source computer. The ZIP contains weights, ordered class mapping, selected training configuration, provenance, available evaluation JSON/plots, and SHA-256 checksums. Record an independent SHA-256 of the source weights before transfer. Copy the ZIP privately to the destination, select an active project, and **Import package** in Model Registry. The package is registered as **unverified** even when its internal checksums pass. With the AI engine running, an administrator compares the source checksum, enters it in **Trusted SHA-256 checksum**, and chooses **Validate checkpoint**. The engine then checks the real detection task and ordered checkpoint class names. Only a validated model appears in Quick Test or Prediction Jobs. The dataset is optional for this inference path; it is needed only to reproduce training.

The portable package does not contain administrator accounts, secrets, raw training images, or full training runs. If the original dataset and complete experiment are needed on another computer, use the full transfer and `import:phase2` workflow above instead. Existing project-local records, database IDs and artifact keys are never copied through a model package.

See the [Phase 3 integration report](docs/reports/phase-3-ai-integration-report.md), [AI engine contract](docs/ai-engine-contract.md), and [database schema](docs/database-schema.md).

## Knowledge Base and detection links

With **Knowledge Base Integration** enabled, the authenticated **Knowledge Base** page lets each project configure structured fields, create and manage records, associate one general record with each class, and preview/import/export UTF-8 CSV. Supported fields include short/long text, integer, decimal, boolean, date, HTTP(S) URL, email, select and identifier. Records can be edited, duplicated, archived and restored. Permanent deletion is blocked when a class or saved detection refers to the record. CSV import validates the entire file and commits all rows together; it never overwrites an existing record. A template and filtered export are available from the page.

Quick Test and saved Results show configured information in the selected detection inspector. A class association describes the **category** detected by YOLO. Plate OCR can prefill an identifier and suggest a specific record in that project. You can correct the reading, repeat the lookup or explicitly link a record. YOLO does not read text, recognize a unique physical asset, or assign a database match confidence. The result keeps the original model predictions and stores a separate Knowledge Base snapshot when saved. Editing or archiving a record does not rewrite that snapshot. Older saved results without snapshots show a current lookup until an explicit **Refresh class link** action saves one.

See the [Knowledge Base completion report](docs/reports/knowledge-base-and-detection-linking-report.md) for the schema, verification evidence, limitations and manual checklist.
