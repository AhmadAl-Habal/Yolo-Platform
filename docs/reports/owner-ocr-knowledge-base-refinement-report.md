# Vehicle OCR and Knowledge Base handoff

27 December 2026 · Windows · Existing local workspace

**The prepared pickup is ready for owner review.** RapidOCR read the visible plate **BBX 3499**. A project-scoped lookup immediately suggested **Demo Vehicle 01**. I compared the plate with the source image and explicitly confirmed the link through the application service. The saved result reopened with its original predictions and seven-field snapshot. Browser sign-in and visual acceptance are still pending.

## Open the demonstration

If the local services are already listening, reuse them. Otherwise run these commands in PowerShell.

```powershell
Set-Location -LiteralPath 'D:\Work\Projects\شبكات عصبونية'
npm.cmd run start:local
```

1. Sign in at [LocalVision on port 3001](http://localhost:3001/sign-in). Open [the saved pickup result](http://localhost:3001/results/cmy5vdl7y0001w1j4if9wxm1k) or find **QA · Santu · Red pickup · OCR review** under Results. Select the plate if necessary. The saved record should have a reviewed snapshot.
2. In [Model Registry](http://localhost:3001/models?projectId=cmy1gy3iy0000w1zwgh4zcmrf), find **Vehicle & Plate — Santu — YOLO11n — 50 epochs**. Expand **License Plate Recognition (OCR)**. The saved plate class is `license-plate` (0) and the vehicle class is `vehicle` (1). Check that its Knowledge Base link opens **Vehicle & Plate Comparison**. Open Fields and [the existing record](http://localhost:3001/knowledge-base?project=cmy1gy3iy0000w1zwgh4zcmrf&record=cmy5vbl6i000fw1tsb3p9qrwj). No template application or data entry is needed on Windows.
3. For a new run, [open Prediction with Santu and the pickup selected](http://localhost:3001/analysis-jobs?projectId=cmy1gy3iy0000w1zwgh4zcmrf&modelId=vehicle-plate-comparison-santu-model&imageIds=cmy1vcq8c0001w1uk00d0c2ws). Alternatively open [Image Library](http://localhost:3001/images), search for `b5e7183b6a5abe6c`, select just the red pickup, choose **Predict selected** and select Santu. Confirm one selected image and start prediction. Prediction saves the completed job automatically.
4. Open the new result. Compare the crop with the prefilled text. Look for a suggested record and the vehicle association. Try an incorrect identifier and **Match identifier** to see a project-specific miss. Restore the correct text, repeat lookup, review the card and choose **Confirm record link**. Refresh and reopen from Results. This confirmation updates that detection's link, so use the new run for experiments.
5. For the single-image path, [open Quick Test](http://localhost:3001/quick-test?modelId=vehicle-plate-comparison-santu-model) and choose the file below. Confirming a record here prepares a review. Choose **Save to Results** to persist it, then open the saved result. Test both languages, both themes and a narrow screen. Check long names, plate selection, the crop, zoom, box alignment, filters, the association selector and feedback below each action.

These URLs use this machine's database IDs and port. Use the menus on another machine.

## Why the original search missed

The source project had all seven fields and the matching record. The selected vehicle project had zero fields and zero records. The old Quick Test link omitted the project, allowing the Knowledge Base selector to default to another project. This explains the missing record in the vehicle project. The exact past clicks were not replayed. Additional friction came from strict identifier spacing and a single-engine reading being ineligible for the existing automatic-link path.

| Persisted item | Verified local ID |
| --- | --- |
| Construction PPE Demo, active | `cmxvhkxab0000w1qc4394j1k6` |
| Source record | `cmy5usnbg006cw1f8qoo47aqy` |
| Vehicle & Plate Comparison, active | `cmy1gy3iy0000w1zwgh4zcmrf` |
| Destination record | `cmy5vbl6i000fw1tsb3p9qrwj` |
| Library image | `cmy1vcq8c0001w1uk00d0c2ws` |
| Validated Santu model | `vehicle-plate-comparison-santu-model` |

### Safety and data preparation

Before writes, the supported SQLite backup script created `storage/backups/localvision-platform-management-2026-12-27T13-11-31-933Z-102caef7-1984-4a51-b398-28062354f020.db` relative to the repository. SQLite quick and full integrity checks passed and foreign-key checks returned no violations. No reset, reseed or migration was used.

`src/server/knowledge/vehicle-template.ts` contains the local transaction used to copy the exact fictional record. It validates existing keys and definitions, checks the destination record for conflicts and uses new IDs. There is no cross-project copy endpoint. The first run created seven fields and one record. An immediate repeat created zero of each. Comparing against the backup verified every definition and value, the source rows and all 201 pre-existing link rows. At copy time the 3 projects, 8 datasets, 15 models, 22 classes, 40 jobs, 54 library images and class associations were unchanged. The later demo added a separate analysis job and snapshots. Existing predictions, including Esmeralda's previously reported Motorcycle classification, were left intact.

**Demo Vehicle 01** · identifier `BBX3499` · description “Fictional vehicle registration for testing”.

| Field | Key | Type | Copied fictional value |
| --- | --- | --- | --- |
| Owner Age | owner_age | INTEGER | 35 |
| Owner ID | owner_id | TEXT | DEMO-001 |
| Owner Name | owner_name | TEXT | Demo Owner 01 |
| Vehicle Color | vehicle_color | TEXT | Red |
| Vehicle Make | vehicle_make | TEXT | Chevrolet |
| Vehicle Model | vehicle_model | TEXT | Silverado |
| Vehicle Year | vehicle_year | INTEGER | 2015 |

All seven are required, searchable and visible in the inspector. None has per-field uniqueness, options or a default. The constraints are empty. All have display order 0, with the normal label tie-break. The Owner Name description is “Fictional vehicle owner name”. The primary identifier remains separate.

## Real image and measured result

- Original name `b5e7183b6a5abe6c_jpg.rf.6c20884c15ce05dff899a3f482647a6f.jpg` in `storage/files/datasets/vehicle-comparison/santu.extracting/test/images/`.
- The existing Image Library file is `storage/files/images/cmy1gy3iy0000w1zwgh4zcmrf/b9b413f7-56da-4c43-8bdc-cf14ee4af724.jpg`. Both files have SHA-256 `6752b183eba2b2cc853b903f25598f11609464a55c44d605f2c9dc1d812af9c9`. The original rear view visibly reads BBX 3499. No new image or dataset import was needed.
- Santu checkpoint `storage/files/models/cmy1gy3iy0000w1zwgh4zcmrf/santu-yolo11n-50e.pt` passed application trust and availability checks. The configuration used confidence 0.25 and IoU 0.45. The real analysis used the existing FastAPI inference and synchronization services on the Windows RTX 3070 Laptop GPU. The second run used the same local engine's inference function on Windows CPU with separate output.

| Execution | Vehicle detection | Plate detection | RapidOCR text | OCR score | Association |
| --- | ---: | ---: | --- | ---: | --- |
| CUDA, saved analysis | 94.60% | 86.11% | BBX 3499 | 99.43% | Plate detection 2 → vehicle 1 |
| CPU, Windows check | 94.60% | 86.09% | BBX 3499 | 99.43% | Plate detection 2 → vehicle 1 |

The CPU run reported 2.59 seconds for its inference loop. Neither run measures Pop!_OS performance. The plate text is real. The ownership and vehicle details come from the fictional record. This single image provides no estimate of general OCR accuracy or unattended identification reliability.

The first lookup returned an unverified candidate without retyping. The single-engine link remained empty until explicit local review. The saved method is `identifier`, with no simulated user session or attributed owner click. A new process read the saved job, compared its prediction payload against the pre-review JSON and verified every snapshot value. The original OCR includes the space. The database identifier remains compact. Ignored evidence under `storage/qa-02/` includes `owner-copy.log`, `owner-vehicle.log`, `vehicle-real.json`, `vehicle-reopened.json` and `owner-vCPU.log`.

## Workflow changes and safeguards

- Model Registry, Quick Test, Prediction, project overview and Results carry project context. A selected project appears by the Knowledge Base actions. Direct record links contain the project and record. The server determines the lookup project from the completed job and validates the detection again on save.
- Recognized text initiates a read-only search. Plate comparisons allow one optional space between 2–4 ASCII letters and 2–5 digits. Case and Unicode normalization retain the existing rules. Generic identifiers, punctuation, class names and stored uniqueness keys remain unchanged. Multiple candidates require review. The independent consensus checks still require matching recognized readings from both engines at or above 70%, an associated eligible vehicle and an exact match. A retry or manual association cannot silently promote the reading.
- The inspector selects a plate when available and groups crop, detector confidence, OCR, retry, vehicle association, database lookup and the record card separately. Hidden fields stay off the card. Technical details hold coordinates, filenames, timings and OCR provenance. A vehicle correction does not change the detected class. Direct selection uses active records in this project. Feedback appears with its action. Confirmed links show the saved snapshot separately from live suggestions.
- Knowledge Base field keys are derived from labels, with stable fallback keys for Arabic and an advanced override. Validation controls follow the type. The optional template adds missing fields, reuses compatible active types, rejects conflicts and never inserts records. New fields are optional in an already populated project to protect existing rows. Class associations continue to describe categories. The [roadmap](../platform-improvement-roadmap.md) keeps dedicated People, Vehicles and License Plates management separate.
- Quick Test shows completion and progress without the old status suffix. Unsaved cleanup is unchanged. The save control blocks repeat submissions, checks the server response and offers the saved page. The same model-specific class editor is reused in Model Registry, Prediction and Quick Test.

## Verification boundaries

| Check | Evidence |
| --- | --- |
| Focused checks | 38 passed, including real pre-review and reopened payloads rendered through React in jsdom |
| Full Vitest | 195 passed in 65 files with two workers and the private artifact inputs enabled. The first run exposed a stale database mock and an unnecessary current-record query for saved links. Both were corrected. |
| Isolated SQLite and UI tests | Template rollback, repeated copy, cross-project rejection, empty and archived records, incorrect and corrected identifiers, ambiguous formats, OCR conflict, unreadable text, uncertain association, direct selection, failure and retry, preview versus saved links, duplicate saves, edited records, navigation and generic models. These are controlled tests. |
| Python | 38 passed, one Starlette test-client deprecation warning. No engine code change. |
| Web | TypeScript, ESLint and Next.js production build passed. All 7 migrations applied. |
| Browser | The available in-app browser followed the protected result URL to `/sign-in`. No signed-in browser was available. Browser upload, protected navigation, confirmation, refresh, visual RTL, theme and mobile acceptance remain for the owner. Server persistence and jsdom rendering were tested separately. |

No training or dependency installation was performed. See the [publication and Pop!_OS guide](github-and-popos-update-readiness.md) for package hashes, the optional OCR profile and environment caveats.
