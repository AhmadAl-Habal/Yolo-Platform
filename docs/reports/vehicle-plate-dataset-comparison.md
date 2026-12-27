# Vehicle and plate dataset comparison — completed experiments

**Status:** Santu and Esmeralda both completed 50 epochs and separate validation and held-out test evaluations. Both validated checkpoints are registered in the application. Duy remains unsuitable for the requested joint vehicle-and-plate detector as supplied. Their test sets differ, so their scores do not constitute a controlled comparison on the same images.

## Inventory and supplied licenses

The owner-provided ZIPs are under `ai/src/localvision_ai/incoming-datasets/`. Original archives are retained and ignored by Git. Extracted data and audit JSON are under `storage/files/datasets/vehicle-comparison/`, also ignored. Both Santu and Esmeralda ZIPs contain three byte-identical `data.yaml` entries: the web importer rejects duplicate ZIP paths. The comparison extractor accepts only byte-identical repeated root `data.yaml`, writes one copy into a fresh isolated extraction, and leaves original ZIPs untouched. Esmeralda's ZIP is 721,448,300 bytes, exceeding the existing web importer's 512 MiB limit; this comparison uses the standalone engine, not the web importer.

| Candidate | Supplied source and license | Archive SHA-256 | Classes and split images |
| --- | --- | --- | --- |
| Santu v1 | `santu-qrdsr/license-plates-us-eu-ve3xn`; README says annotations CC BY 4.0 and source images CC BY 2.0. Preserve source attribution and check image-level rights. | `672c9db93ee6b98dc963b4adbbd23f6383a2a5abc3b8e61aa2dee0e86e30bbb8` | 0 `license-plate`, 1 `vehicle`; 245 train / 70 validation / 35 test. |
| Esmeralda v1 | `esmeralda-tuidf/car-and-license-plate-detection-n68ss`; archive states CC BY 4.0. Verify individual image rights and attribution before distribution. | `c4ed6a814b5cd04479b3b3d0a6e641a4fa247188c4a23286c399b862919454c0` | 0 `Car`, 1 `License-plate`, 2 `Motorcycle`; 130 / 100 / 90. |
| Duy v7 | `duy-hzb5y/test-3iq1t`; archive states CC BY 4.0. Verify source image rights before use. | `d43016e282d2d95aee8513bfcb4e17b15f0eabaf1468a277bd5023390e1212b6` | 0 `bike`, 1 `car`; 491 / 139 / 70. The received archive does **not** have classes named `0` and `2` in `data.yaml`. |

Santu's archive README identifies the Open Images source, CC BY 4.0 annotations and CC BY 2.0 images. Its Roboflow model page independently describes 350 images and vehicle/plate classes: https://universe.roboflow.com/santu-qrdsr/license-plates-us-eu-ve3xn. Published Roboflow model scores are not this project's results.

## Annotation audit

| Candidate / split | Images | Per-class annotation counts in class-ID order | Missing labels | Invalid lines |
| --- | ---: | --- | ---: | ---: |
| Santu train / validation / test | 245 / 70 / 35 | plate 326 / 84 / 45; vehicle 467 / 134 / 67 | 0 / 0 / 0 | 0 / 0 / 0 |
| Esmeralda train / validation / test | 130 / 100 / 90 | car 151 / 265 / 288; plate 283 / 212 / 223; motorcycle 234 / 42 / 25 | 0 / 0 / 0 | 0 / 0 / 0 |
| Duy train / validation / test | 491 / 139 / 70 | bike 396 / 113 / 51; car 279 / 78 / 40 | 0 / 0 / 0 | 0 / 1 / 0 |

The Duy validation label `valid/labels/ngoaigiao4_jpg.rf.35c7dd536d927486e257f1e50a774b0b.txt` line 1 has multiple polygon coordinate pairs, rather than the required five-field YOLO detection box. The engine preflight rejects it. Visual inspection of six Duy training samples shows class 0 boxes around motorcycle **plates** and class 1 boxes around car **plates**; they are not demonstrated as full vehicle boxes. Thus it cannot train the requested vehicle/plate detector as supplied. Do not silently relabel or repair the original.

The engine preflight passed Santu and Esmeralda, including split directories, label format, class indices and exact image hash separation. Santu's retained extraction is `storage/files/datasets/vehicle-comparison/santu.extracting/`: Windows denied the final directory rename after extraction and audit completed, so its verified current path is used directly. Esmeralda and Duy are in sibling `esmeralda/` and `duy/` directories. Audit files record every box size and validation finding.

Santu's training plate boxes span 7–516 pixels wide and 6–188 high (medians 115.5 × 54 pixels); test plate boxes span 6–382 × 4–180 (medians 133 × 62). Common image sizes are 1024×768 and 1024×683. A six-image training contact sheet showed both readable close views and distant, tiny plates, with vehicle and plate annotations in several contexts. An exploratory Tesseract pass over ten ground-truth training plate crops returned some text for **4/10**, all with reported confidence below 0.70; there is no transcription ground truth, so this is not recognition accuracy and must not be treated as a statistically representative test. The current application automatically looks up only OCR results at or above 0.70, so real recall may be limited. Review raw crops and correct text manually.

All 320 Esmeralda images are 4032×3024. License-plate box medians are approximately 252×225, 239×180 and 203×164 pixels in train, validation and test respectively, but training resizes to 640 pixels. Six reviewed training images include Thai plates, parking-lot views and motorcycle clusters. Existing English-only Tesseract is not validated for Thai text. Motorcycle annotation distribution differs substantially across splits (234 train, 42 validation, 25 test), and images appear to share locations; accuracy on a different site remains uncertain.

Exact SHA-256 checks found no identical images across splits within each archive or across the three datasets. A simple 64-bit difference hash with threshold 3 found zero cross-split or cross-dataset candidates. This limited screen cannot rule out near duplicates, sequential photos, crops or re-encoded related scenes; no independent common external test set is available. `storage/files/datasets/vehicle-comparison/cross-dataset-audit.json` records the cross-dataset screen. The small test sets and visibly different domains prevent direct head-to-head claims from their test scores alone.

## Completed experiments and evaluation

Both runs used the existing YOLO11n pretrained weights (SHA-256 `0ebbc80d4a7680d14987a577cd21342b65ecfd94632bd9a8da63ae6417644ee1`), 50 epochs, image size 640, batch 4, two workers, CUDA, AMP, patience 15 and seed 42. Training selected its checkpoint on validation; held-out test evaluation was separate. Run manifests say completed, each `results.csv` has 50 recorded epochs, and both evaluation JSON files exist. The corresponding best checkpoint matches its recorded SHA-256 and passed the application's trusted-manifest, checksum and engine loading/class-mapping validation. The earlier Windows multiprocessing failure and interrupted initial Santu attempts remain preserved under their original run paths; they are not represented as completed jobs.

| Experiment | Training started (UTC) | Recorded training duration | Run directory | Best checkpoint SHA-256 |
| --- | --- | ---: | --- | --- |
| Santu | 2026-12-24 10:44:23 | 808.23 s | `storage/files/runs/vehicle-santu-20261224T104413Z/` | `5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e` |
| Esmeralda | 2026-12-24 10:58:16 | 620.08 s | `storage/files/runs/vehicle-esmeralda-20261224T105805Z/` | `1b7b680bba206f118f333b4d67cd239a72781c07f0f8b68a21ab68a867e5e90f` |

| Experiment | Split | Precision | Recall | mAP50 | mAP50–95 |
| --- | --- | ---: | ---: | ---: | ---: |
| Santu | Validation | 0.8956 | 0.8072 | 0.8796 | 0.6710 |
| Santu | Held-out test | 0.8483 | 0.7961 | 0.8626 | 0.6842 |
| Esmeralda | Validation | 0.9343 | 0.9175 | 0.9633 | 0.6727 |
| Esmeralda | Held-out test | 0.8760 | 0.8544 | 0.9117 | 0.6315 |

| Held-out class | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Santu license-plate | 0.9218 | 0.8222 | 0.8754 | 0.6857 |
| Santu vehicle | 0.7747 | 0.7699 | 0.8498 | 0.6827 |
| Esmeralda License-plate | 0.9319 | 0.7368 | 0.8579 | 0.4315 |
| Esmeralda Car | 0.8718 | 0.8265 | 0.8954 | 0.6830 |
| Esmeralda Motorcycle | 0.8244 | 1.0000 | 0.9817 | 0.7801 |

These scores measure object detection, not OCR accuracy. Esmeralda has higher aggregate test mAP50 on its own dataset, while Santu has higher plate mAP50–95 on its own dataset. Their image domains, class sets and test splits differ, so neither observation establishes superiority on common images. Santu is the practical first OCR demonstration candidate because inspected images contain English-readable plates; Thai-language OCR for Esmeralda remains unverified. Neither has an independently established OCR accuracy.

## Application registration

Project **Vehicle & Plate Comparison** contains **Vehicle & Plate — Santu — YOLO11n — 50 epochs** and **Vehicle & Plate — Esmeralda — YOLO11n — 50 epochs**, their datasets and two completed imported experiment records. Model IDs and relationships stay internal. The class orders are `[license-plate, vehicle]` and `[Car, License-plate, Motorcycle]`; OCR plate/vehicle class settings are stored on the corresponding models. Training history, evaluation JSON, per-class results and saved plots remain in the original run directories and are exposed by the existing Evaluation loader. Validation and held-out test stay separate. Compare Models flags differing datasets; no common-test comparison is implied.

Registration is performed by `npx.cmd tsx scripts/register-vehicle-comparison.ts --apply` with the existing engine and environment configured. It verifies original run metadata, checkpoint hashes, evaluation splits and class mappings, uses the same checkpoint validation as the model validation endpoint, and uses deterministic project-scoped identifiers. It was run twice on an isolated database with identical resulting records before registration on the owner's database. The dataset aliases are Windows directory junctions to the retained extractions; the original ZIPs and runs were not removed. Those junctions must be recreated by the script when transferring this project to another machine. Dataset download through the app is not available for these aliases; the original archives remain in `ai/src/localvision_ai/incoming-datasets/`.

Before registration, SQLite online backup and `quick_check` succeeded: `storage/backups/localvision-platform-management-2026-12-24T11-16-27-770Z-45f386b3-e64b-4ce2-ae29-c86b369b3c3e.db`. No database migration was required. Existing PPE projects and records were retained. The application must be running with its configured local AI engine for validation, Quick Test and analysis.

Owner navigation: sign in, open **Projects → Vehicle & Plate Comparison**, then **Model Registry** to inspect either validated model; use **Evaluation** to select a model, switch validation/test, inspect per-class results and plots, or compare the models. Use **Quick Test**, select one of these models and upload an image; review OCR and association before correcting and saving, then reopen from **Results**. The model can also be selected in **Analysis Jobs**. Imported history records are completed external experiments, not live training processes. Available charts depend on the saved artifacts; missing values should be shown as unavailable.

## Real inference and isolated knowledge workflow

Real Santu `best.pt` inference and installed Tesseract ran on all 35 held-out test images and the first 45 training images. Results and crops are in `storage/vehicle-registration-verification/`. The tested plate OCR results were unreadable or below the application's 0.70 automatic lookup threshold. Some vehicle associations were ambiguous, and detection errors occurred; these remain visible rather than guessed. This is an exploratory check, not a labeled OCR accuracy study.

In an isolated cloned SQLite database, the held-out image `b9f5b9acf1777acf_jpg.rf.e8e6e7301343e99572bea7c21dd46688.jpg` produced a plate detection confidence of 0.9244; Tesseract returned `! GLENIE |` at 0.6139 OCR confidence, and the plate was associated with a vehicle. The characters `GLENIE` were visually checked against the crop, while the punctuation was an OCR error. Automatic lookup did not run because the OCR confidence was below threshold. Manually correcting the identifier to `GLENIE` matched a clearly fictional test record; saving, restarting the isolated web server and reopening preserved that match and historical result. No fictional knowledge entry was added to the owner's database. This demonstrates the real detection/OCR path and manual lookup, not successful automatic YOLO-to-database matching. The saved result HTTP page returned 200; visual layout and interactive browser acceptance remain pending.

## Verification and limitations

The app's evaluation loader returned both names, dates, 50 epochs, distinct validation/test data and available plot references. Focused Vitest tests passed (5 files, 13 tests), TypeScript typecheck passed, ESLint passed, and the production build passed. The isolated real Quick Test exercised model loading, Tesseract, correction, project-scoped lookup, save and reopening after web restart. The separate earlier identifier fixture tests do not count as real model inference. Owner visual acceptance in a browser, actual Pop!_OS behavior, and a fully automatic match at sufficiently high verified OCR confidence remain pending. A policy rejection prevented launching a separate isolated browser-preview server; no browser restriction was bypassed.
