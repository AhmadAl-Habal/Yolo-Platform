# LocalVision AI v1.0.0 · Local Edition

**Draft for the owner’s GitHub release.** The proposed tag is `v1.0.0`. This is a local, authenticated application for Windows and Linux x86-64.

## What ships

- Project and class management, annotated dataset preview, YOLO and Roboflow ZIP validation and versioned imports.
- Official YOLO11 architecture selection, explicit weight installation, low-memory presets, fine-tuning, training history and job logs.
- Validated model registration, private portable packages and evaluation with separate validation and held-out test measurements.
- Prediction Studio with automatically saved Prediction Jobs and one-image Quick Test with explicit saving. Interactive inspection, standalone OCR and retry, reviewed record linking and YOLO export are included.
- English and Arabic interfaces, RTL, light and dark themes. Knowledge Base Integration, Storage Diagnostics, Original Training Artifacts and Image Sources start hidden for new browser profiles. Hiding them preserves data.
- [Arabic user manual](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/manual/LocalVision_AI_V1_User_Manual_AR.pdf) and [Arabic technical and scientific report](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/technical-report/LocalVision_AI_V1_Technical_Scientific_Report_AR.pdf). HTML versions and supporting assets are in the repository.

## Install or update

Read the [installation guide](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/installation.md) or use the [existing Pop!_OS update commands](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/reports/v1-0-0-release-readiness.md#existing-pop_os-update). Back up the database and private files before updating. Apply the seven existing migrations through `npm run setup`. This release preparation introduces no new migration. Keep a working Python environment. CPU, CUDA and optional OCR installation are separate decisions.

Use `npm.cmd run start:local` in PowerShell or `npm run start:local` in Bash. The default address is [http://localhost:3000/sign-in](http://localhost:3000/sign-in). Keep credentials, datasets, trained weights, records and results private. Follow the [transfer guide](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/installation.md#private-transfer) to reuse trusted models.

## Limits

The physical Pop!_OS T500 remains to be tested. Its 2 GiB of VRAM can limit even small workloads. Validate OCR against the image and review generated labels. A single-image export cannot supply an independent validation split. Older dataset imports may lack the original ZIP. Detection mAP does not measure OCR accuracy. See [verification and owner checks](https://github.com/AhmadAl-Habal/Yolo-Platform/blob/v1.0.0/docs/reports/v1-0-0-release-readiness.md).
