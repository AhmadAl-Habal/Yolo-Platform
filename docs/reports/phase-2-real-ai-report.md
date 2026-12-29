# Phase 2: real YOLO training, evaluation, and inference

## Scope and dataset

The standalone Python engine uses Ultralytics YOLO11 detection with generic YOLO class mappings. No FastAPI service, web dashboard, or application database changes are part of this phase.

The demonstration dataset is [Ultralytics Construction-PPE](https://docs.ultralytics.com/datasets/detect/construction-ppe/), attributed to the Ultralytics team (November 2026) under CC BY 4.0. The original ZIP includes `LICENSE.txt`, `README.md`, and a per-image SHA-256 manifest. The source archive is `storage/files/datasets/construction-ppe-source.zip` (647,666,037 bytes; SHA-256 `e5817aa9c73f33e525d76ca6bc6af4e4eac9dceaa9bcfef1cfd1a71c09fbc1232`). No account was needed for the official public download.

The prepared training dataset is `storage/files/datasets/construction-ppe-v1/data.yaml`. Its original 800 training images remain in train; the original 200 validation images were deterministically divided into 100 validation and 100 held-out test images with seed 42. It contains 11,902 train, 1,484 validation, and 1,477 test annotations: **14,863 total** across 12 classes. Pillow verified every image; YOLO class IDs and normalized boxes were checked; no identical images occur across splits. The class mapping, original split, source checksum, attribution, and transformation are recorded in `split-manifest.json`.

The application import package is `storage/files/datasets/construction-ppe-v1-import.zip` (230,721,876 bytes; SHA-256 `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`). Its images were resized to at most 1280 pixels and encoded as quality-85 JPEG; a few labels were shifted inward by up to 0.00001 in normalized coordinates to satisfy the existing importer's exact boundary check. It retains all splits, classes, and annotation counts, and includes the license, original README, split manifest, and `PACKAGE-CHANGES.txt`. The original 182 MB partial archive was preserved as `construction-ppe-v1-import.interrupted.zip`; it failed ZIP opening and is not an import artifact. The final ZIP passed `ZipFile.testzip()` and the actual `validateYoloZip()` TypeScript importer with **zero issues** and counts 800/100/100 and 14,863 objects.

## Environment

- Python 3.11.9; PyTorch 2.7.1+cu128; torchvision 0.22.1+cu128; Ultralytics 8.3.253; NumPy 2.4.6; Pillow 13.0.0; PyYAML 6.0.5.
- NVIDIA RTX 3070 Laptop GPU with 8 GB VRAM; NVIDIA driver 621.47. The CUDA verification script ran a real matrix multiplication and synchronization successfully. Smoke training reported roughly 1.4–1.6 GB GPU allocation; the full training console log's largest reported allocation was 1.66 GB.
- The official `yolo11n.pt` pretrained checkpoint was fetched by Ultralytics. The model transferred 448 of 499 matching items to the 12-class detection head.

## Smoke run recovery

Run: `storage/files/runs/yolo11n-20261219T223724Z-bf28301f`. Configuration: YOLO11n transfer learning, 640 image size, batch 8, 2 workers, CUDA, AMP, seed 42, 3 epochs, patience 12.

`results.csv` has exactly three epoch rows, and `progress.json` reports epoch 3. Both `best.pt` and `last.pt` load as locally generated YOLO detection checkpoints with the expected 12 classes and identical SHA-256 `a39a3cbcac75d141d57d53b5e704f2316cbdb823837c73f3e08079d1237cbb16`. The stripped checkpoint metadata shows the requested three-epoch configuration. The run ended before its own `run.json` and final plots were written. The stale `running` status was reconciled to **`interrupted` at `finalization`** with `epochsCompleted: 3`; the original metadata is preserved as `run-original.json`. The CSV's final `time` value is 152.374 seconds; it is an Ultralytics recorded training time, not a verified total wall duration.

Final recorded smoke validation metrics: precision 0.60908, recall 0.46684, mAP50 0.48449, mAP50–95 0.32673. Held-out test evaluation of `best.pt` measured precision 0.55651, recall 0.48135, mAP50 0.48819, mAP50–95 0.32854 over 100 images and 1,477 objects. Results, per-class metrics, confusion matrix, and native plots are in `evaluation-test/`. CUDA inference on 10 held-out images produced 87 detections in 7.22 seconds including startup and image drawing; annotated PNGs and structured results are in `inference-20261220T010256Z-f7f58ba9/`.

## Full YOLO11n experiment

A separate run from official pretrained weights completed normally at `storage/files/runs/yolo11n-20261220T010343Z-a5f66c2a`. Configuration: **50 epochs**, 640 image size, batch 8, 2 workers, CUDA, AMP, patience 15, seed 42. `run.json` records 50 completed epochs and **2,755.16 seconds** (45 minutes 55 seconds) of wall duration. The final/best epoch was 50. `best.pt` is 5,478,737 bytes with SHA-256 `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`. `last.pt`, `results.csv`, `results.png`, loss/precision/recall curves, confusion matrices, example batches, `manifest.json`, and `progress.json` are present. The persistent console log is `storage/files/runs/console-train-20261220-040331.log`.

| Split and checkpoint | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Smoke, epoch 3 validation CSV | 0.60908 | 0.46684 | 0.48449 | 0.32673 |
| Smoke, independent test evaluation | 0.55651 | 0.48135 | 0.48819 | 0.32854 |
| Full, epoch 50 validation CSV | 0.88357 | 0.66730 | 0.75062 | 0.54161 |
| Full best checkpoint, separate validation evaluation | 0.89553 | 0.66748 | 0.74900 | 0.54372 |
| Full best checkpoint, independent test evaluation | 0.86272 | 0.70009 | 0.76689 | 0.54872 |

The full model improved independent test mAP50 by **0.27870** and mAP50–95 by **0.22018** absolute over the smoke model. These are measured on this dataset and held-out split, not a guaranteed deployment accuracy. The validation evaluation JSON is in `evaluation-val/evaluation.json`; the independent test evaluation JSON is in `evaluation-test/evaluation.json`. Both include all 12 per-class results, a 13×13 confusion matrix including background, the 50-epoch training history, and separate evaluation durations (60.56 seconds validation; 60.66 seconds test).

| Held-out test class | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| helmet | 0.957 | 0.764 | 0.879 | 0.674 |
| gloves | 0.854 | 0.744 | 0.815 | 0.613 |
| vest | 0.934 | 0.912 | 0.939 | 0.751 |
| boots | 0.862 | 0.677 | 0.755 | 0.586 |
| goggles | 0.905 | 0.969 | 0.974 | 0.642 |
| Person | 0.919 | 0.906 | 0.939 | 0.783 |
| no_helmet | 0.867 | 0.588 | 0.641 | 0.410 |
| no_goggle | 0.614 | 0.209 | 0.335 | 0.108 |
| no_gloves | 0.843 | 0.532 | 0.590 | 0.377 |
| no_boots | 0.904 | 0.667 | 0.754 | 0.570 |
| forklift | 0.795 | 0.853 | 0.894 | 0.593 |
| no_vest | 0.897 | 0.580 | 0.687 | 0.479 |

Final epoch training losses were box 0.67442, class 0.52173, and DFL 0.90708; validation losses were box 0.76604, class 0.56341, and DFL 0.94337. The per-epoch values and curves are in `results.csv` and `results.png`. The low held-out recall for `no_goggle` (0.209) is a material limitation; application use needs more representative data and validation on deployment images.

## Final inference proof

The same first 10 sorted held-out test images (2048×1536, 1536×1024, and other varied sizes) were processed with `best.pt` on both devices. Both produced **137 detections** with the same class counts and 10 annotated PNGs each. The structured JSON includes source dimensions, class index and name, confidence, pixel `xyxy`, normalized YOLO `xywh`, per-image processing time, batch duration, source checksum, and annotated image path.

| Device on this workstation | Images | Detections | Mean recorded processing time/image | Batch wall time, including setup and output |
| --- | ---: | ---: | ---: | ---: |
| RTX 3070 Laptop CUDA | 10 | 137 | 44.98 ms | 9.03 s |
| Intel CPU on this workstation | 10 | 137 | 102.25 ms | 8.08 s |

The batch wall times include model setup, I/O, and drawing, so they should not be interpreted as steady-state accelerator throughput. The GPU's recorded model processing time per image is lower. These CPU results do **not** measure the separate Intel i5/Iris Xe demonstration workstation. CUDA outputs are in `inference-20261220T062858Z-949d5840/`; CPU outputs are in `inference-20261220T062947Z-6a50a254/`. For example, the first test image produced eight detections including `Person` at confidence 0.98 and `no_gloves` at confidence 0.95; its JSON records the 2048×1536 original dimensions.

## Reproduction and monitoring

Run from PowerShell in the project directory:

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
$env:PYTHONUTF8 = '1'
$env:PYTHONPATH = 'ai/src'
ai\.venv\Scripts\python.exe ai\verify-cuda.py
ai\.venv\Scripts\python.exe -m localvision_ai.cli validate-dataset storage\files\datasets\construction-ppe-v1\data.yaml --storage-root storage\files\datasets
ai\.venv\Scripts\python.exe -m pytest ai\tests -q
node_modules\.bin\tsx.cmd ai\tests\verify_import_package.ts storage\files\datasets\construction-ppe-v1-import.zip
```

For a new full run (do not issue while one is already active):

```powershell
& '.\ai\run-training.ps1' -Mode train -Epochs 50
```

Monitor the newest run and console log in another PowerShell window:

```powershell
$run = Get-ChildItem 'storage\files\runs' -Directory | Sort-Object CreationTime -Descending | Select-Object -First 1
Get-Content (Join-Path $run.FullName 'progress.json') -ErrorAction SilentlyContinue
Get-Content (Join-Path $run.FullName 'results.csv') -Tail 3 -ErrorAction SilentlyContinue
$log = Get-ChildItem 'storage\files\runs\console-train-*.log' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
Get-Content $log.FullName -Tail 20
```

Only if a non-final full run is interrupted and its `weights/last.pt` exists:

```powershell
& '.\ai\run-training.ps1' -Mode resume -Checkpoint (Join-Path $run.FullName 'weights\last.pt')
```

Evaluate validation and test separately after training:

```powershell
$env:PYTHONUTF8 = '1'
$env:PYTHONPATH = 'ai/src'
$best = Join-Path $run.FullName 'weights\best.pt'
$data = 'storage\files\datasets\construction-ppe-v1\data.yaml'
$storage = 'storage\files\datasets'
ai\.venv\Scripts\python.exe -m localvision_ai.cli evaluate --weights $best --data $data --storage-root $storage --split val --device cuda
ai\.venv\Scripts\python.exe -m localvision_ai.cli evaluate --weights $best --data $data --storage-root $storage --split test --device cuda
$images = @(Get-ChildItem 'storage\files\datasets\construction-ppe-v1\images\test' -File | Sort-Object Name | Select-Object -First 10 -ExpandProperty FullName)
ai\.venv\Scripts\python.exe -m localvision_ai.cli infer --weights $best --images $images --output-root $run.FullName --device cuda
ai\.venv\Scripts\python.exe -m localvision_ai.cli infer --weights $best --images $images --output-root $run.FullName --device cpu
```

## Tests and integration limits

Four focused Python tests pass for Unicode paths, class mappings, dataset validation, training configuration, manifests, metric JSON, and detection JSON. `pip check` found no broken requirements and `npm run typecheck` passed. The actual TypeScript importer accepted the adapted ZIP with zero validation issues. The standalone CLI writes normalized YOLO boxes (`x,y,width,height`), pixel `xyxy`, class indexes/names, confidence, dimensions, durations, and artifact paths. The current TypeScript/Zod engine contracts specify job requests, status, progress, health, and hardware; they do not define an inference-result or evaluation-result schema yet. The standalone JSON uses the documented normalized coordinate convention and 0–100 progress range, but the future HTTP adapter will still need explicit output schemas. It does not yet expose the future `/training/jobs` or `/inference/jobs` HTTP contract. FastAPI orchestration, authenticated web job wiring, and inference testing on the separate Intel Iris Xe workstation remain later integration tasks.
