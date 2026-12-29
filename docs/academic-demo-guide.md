# LocalVision AI academic demonstration

**Release acceptance:** The [final QA report](reports/final-release-readiness-report.md) verified the existing trained model with real Windows CPU and CUDA inference and a focused browser walkthrough. The [owner checklist](final-acceptance-checklist.md) still requires full visual and Pop!_OS CPU acceptance. The proposed v1.0.0 release is not yet tagged or published.

## Choose the demo scope

V1 starts with **Knowledge Base Integration** off. For vision alone, skip the record, matching and knowledge CSV steps. OCR still works on configured models. Before demonstrating any record links, enable **Settings → Optional Features → Knowledge Base Integration** in the presentation browser. Turning it off again hides saved links without deleting them.

## Objective and architecture

LocalVision AI demonstrates the lifecycle of a local object detection system: annotated data, transfer learning, evaluation, inference, and enrichment of detections from a project Knowledge Base. It is a teaching and prototype platform, not a safety compliance system. **Next.js** provides the authenticated interface, project workflows and protected API. **Prisma and SQLite** store local projects, metadata, jobs, records and result snapshots. **Python and FastAPI** run the AI service. **PyTorch and Ultralytics** load YOLO11 models, train, evaluate and infer. The Next.js and Python services share local artifact storage but the Python engine does not write application SQLite.

YOLO11n is a compact object detector. Its pretrained weights provide an initialization for transfer learning; labeled project images adapt its detection head to the dataset classes. A predicted box has a class index/name, pixel coordinates and a confidence value. That confidence describes the model prediction, **not** a Knowledge Base match or a safety determination. A class association adds general category information. A specific inventory record is matched only when a person supplies its identifier or links it directly; YOLO does not read identifiers or recognize an individual machine.

## Verified demonstration baseline

The existing [Ultralytics Construction-PPE dataset](https://docs.ultralytics.com/datasets/detect/construction-ppe/) is credited to Ultralytics under CC BY 4.0. The prepared import archive preserves the original license, README, class IDs and labels. Its 800 train, 100 validation and 100 held-out test images contain 11,902, 1,484 and 1,477 annotations respectively (14,863 total). The original source had 800 train and 200 validation images; the latter were deterministically divided into validation and held-out test groups. Classes, in index order: `helmet`, `gloves`, `vest`, `boots`, `goggles`, `Person`, `no_helmet`, `no_goggle`, `no_gloves`, `no_boots`, `forklift`, `no_vest`.

The saved run `yolo11n-20261220T010343Z-a5f66c2a` completed **50 epochs** from official pretrained YOLO11n weights. Its recorded configuration is 640 px images, batch 8, two workers, CUDA, AMP, patience 15 and seed 42. Recorded duration: **2,755.16 seconds (45 min 55 sec)**. Optimizer selection is not present in the run metadata; the interface should show it as unavailable if not found in the available history. The checkpoint is 5,478,737 bytes with SHA-256 `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`.

| Split | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation | 0.89553 | 0.66748 | 0.74900 | 0.54372 |
| Held-out test | 0.86272 | 0.70009 | 0.76689 | 0.54872 |

These numbers come from `evaluation-val/evaluation.json` and `evaluation-test/evaluation.json`. The Evaluation page also reads actual per-class metrics, a confusion matrix, the 50 recorded history rows and saved curves. Test images are separate from the training split, but the held-out group came from the original validation set; newly acquired external images would provide stronger evidence of deployment behavior. In particular, the [Phase 2 report](reports/phase-2-real-ai-report.md) notes weak held-out recall for `no_goggle`. No accuracy threshold is promised.

## Prepare the local demo

Install and start the two services using the existing [Windows or Pop!_OS instructions](../README.md). Keep the dataset, weights, database and `.env` out of Git. If this computer does not yet have the verified experiment registered, follow the [transfer and import section](../README.md#transfer-and-register-the-completed-50-epoch-experiment), then run the following from the repository root. **Preview is read-only.** The explicit apply creates an isolated project in the current local database; it does not modify the owner's existing Construction PPE project.

```powershell
# Windows PowerShell
npm.cmd run demo:setup
npm.cmd run demo:setup -- --apply
npm.cmd run start:local
```

```bash
# Pop!_OS
npm run demo:setup
npm run demo:setup -- --apply
npm run start:local
```

The setup verifies the completed run, model checksum, ordered 12-class mapping, license metadata, evaluation split JSON, training history and 800/100/100 dataset directories before writing. Repeating `--apply` reuses the project and its records. The demo dataset version references the already imported dataset directory; it does **not** copy the 230 MB archive or extracted images. It hardlinks the approximately 5.5 MB trusted checkpoint where supported (otherwise copies it) and links or copies two held-out JPEGs. It adds five generic fields, 12 **illustrative** class records and one explicitly **fictional** forklift asset record with identifier `DEMO-FORKLIFT-001`. These are examples, not manufacturer specifications or verified safety rules. Do not remove the underlying imported dataset while using the demo project.

Use **Projects → Construction PPE Academic Demo** as the starting point. Its suggested action changes with actual dataset, model, Knowledge Base and result state. Open the dataset to inspect split counts, classes and ground-truth boxes. Open Training Jobs for installed base models and settings. Open Evaluation for saved curves, validation versus test metrics and per-class results. In Quick Test select the demo model and upload one of the two **held-out test images** from the demo's image library or dataset test split; the upload field expects a local file. These images are not new external photographs. Save the result, then reopen it from Results. Select a forklift detection in the second example, enter `DEMO-FORKLIFT-001`, and verify the match is labeled as manually supplied. A batch Analysis Job can use the two prepared library images without re-uploading them.

## Presentation sequences

### A. Quick demonstration, about 5 minutes

1. Sign in and open the demo project overview; explain the two services and the local database.
2. Open Dataset Explorer, show a test or validation image and its ground-truth boxes and 12-class mapping.
3. Open Evaluation, distinguish validation from held-out test and show mAP50–95 plus a real curve.
4. Open a previously saved result or run one CPU/CUDA Quick Test, point out class, confidence, box and timing.
5. Select a detection to show a general class record; explain that an inventory identifier requires manual entry.

### B. Standard demonstration, about 10 minutes

Follow the quick sequence, then show the Base Model Registry and training configuration, the recorded 50-epoch history and duration, a two-image batch result, Save to Results, reopening, and JSON/CSV export. Compare a general forklift class association with a manually entered fictional identifier. State that no live retraining is needed for this presentation.

### C. Technical demonstration, about 20 minutes

Follow the standard sequence and inspect `data.yaml`, split counts, image and label paths, ordered class IDs, trusted checkpoint manifest and SHA-256. Explain pretrained initialization, image size, batch, CUDA/AMP, patience, effective settings, and train/validation losses. Review the held-out test confusion matrix, per-class table and a limitation such as `no_goggle` recall. Show the Next.js → FastAPI job path, one real Quick Test, saved historical Knowledge Base snapshot after a record edit, and the separate CPU inference choice. A short **owner-controlled** training experiment may be shown as an integration demo, clearly distinguished from the 50-epoch baseline; do not claim its metrics are comparable.

## Second independent domain, owner-selected

Choose a separate Roboflow or similar YOLO detection dataset (electronic parts, plants, products or another domain) with a license that permits the planned demonstration and retain attribution. Export YOLO-compatible images/labels and `data.yaml`, inspect actual class order and `train`/`val`/`test` paths, then create a new LocalVision project. Import and validate the ZIP, inspect several annotations, and ensure the test split is independent. Install the official YOLO11n base weight through Base Models, run preflight and train on the Windows CUDA workstation. Evaluate the resulting checkpoint on both validation and held-out test images, then create domain-specific Knowledge Base fields, records and class links. Export its portable model package, transfer it privately to the Pop!_OS workstation, import it into a project there, and validate the checkpoint against an independently recorded source SHA-256 with the engine running. Run CPU inference and measure latency on that machine. The portable model package does not move a dataset or Knowledge Base; use the dataset importer and Knowledge Base CSV workflow separately. Do not assume the Construction PPE result generalizes to another domain.

## Transfer to the Pop!_OS CPU workstation

1. Clone the private repository and install the Pop!_OS CPU profile from README. Create a **new local** `.env`, database and administrator. Never transfer credentials, authentication sessions or tokens.
2. For the full demo, transfer the Construction PPE ZIP and the 50-epoch run files at the [relative paths listed in README](../README.md#transfer-and-register-the-completed-50-epoch-experiment). Verify both published SHA-256 values, run `npm run import:phase2`, then preview/apply `npm run demo:setup`. This reconstructs dataset, model, class, evaluation and illustrative Knowledge Base state without transferring SQLite or retraining. The two example images come from the imported test split.
3. If only inference is required, export the portable model ZIP from Model Registry. Import it into a destination project, validate the source checksum with the running engine, and upload an image. The package includes weights, class mapping and available evaluation artifacts, but not the dataset, historical jobs, library images or Knowledge Base records.
4. For a different project's Knowledge Base, recreate its field definitions and class associations in the destination project, use UTF-8 CSV export/import for records, and check class mappings before linking. Historical detection links and job records stay in the source database; the model package and CSV do not transfer them.
5. Start both services with `npm run start:local`, choose **CPU** for inference, then record actual latency on the Intel machine. Windows CPU measurements do not establish Pop!_OS performance.

## Manual acceptance

- [ ] Sign in, open the demo project, and follow its suggested next action and contextual links.
- [ ] Browse dataset train/validation/test images, ground-truth boxes and class distribution.
- [ ] Inspect the installed base model, recorded training settings, 50 epochs, curves and validation versus held-out test metrics.
- [ ] Run Quick Test on each held-out example; inspect boxes, colors, confidence, counts, processing time and class-linked descriptions.
- [ ] Save and reopen results; enter the fictional forklift identifier manually and verify a historical snapshot remains after a later record edit.
- [ ] Run a two-image Analysis Job and download prediction JSON, prediction CSV and Knowledge Base CSV.
- [ ] Restart both services and verify project, model, records and results remain.
- [ ] Repeat CPU inference on the actual Pop!_OS workstation and record device and latency there.
