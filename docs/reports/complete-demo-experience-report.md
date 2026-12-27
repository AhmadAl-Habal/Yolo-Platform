# Milestone 7: Complete demo experience

## Delivery

The first-time journey now has an explicit, optional Construction PPE academic demo setup and a project overview that shows the next useful action from real project state. The overview summarizes dataset readiness, source/license, splits, annotation count and classes; trusted model, architecture and recorded training settings; separate validation and held-out test metrics; saved results; and Knowledge Base configuration. Import and Training links preserve project and dataset selection. Quick Test and Results provide actionable empty states. Project deletion now counts Knowledge Base records and associations as dependencies. No schema migration, new dependency, retraining, dataset download or production data seed was required.

`npm run demo:setup` is read-only. `npm run demo:setup -- --apply` explicitly creates or reuses the `Construction PPE Academic Demo` project in the selected local database. It verifies the baseline before writing, shares the existing imported dataset and evaluation run, reuses the trusted checkpoint through a hardlink when supported (otherwise a 5.5 MB copy), and adds two small held-out images, 12 classes/associations, five fields, 12 illustrative class records and one **fictional** inventory record. It does not duplicate the dataset archive or change the owner's original project. The owner's production database has **zero** demo projects after this implementation.

## Baseline evidence

The saved `run.json` says `completed`, records 50 epochs and 2,755.16 seconds, and names YOLO11n, 640 px, batch 8, CUDA, AMP, patience 15, seed 42. `results.csv` has 50 epoch rows. The imported dataset's resolved train/validation/test image directories contain **800/100/100** images; its preserved package metadata credits Ultralytics Construction-PPE under CC BY 4.0. The package includes 14,863 annotations and the ordered 12-class mapping documented in the [academic guide](../academic-demo-guide.md). Checkpoint SHA-256 `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553` matches the manifest. The import ZIP SHA-256 is `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`.

| Saved evaluation | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation | 0.89553 | 0.66748 | 0.74900 | 0.54372 |
| Held-out test | 0.86272 | 0.70009 | 0.76689 | 0.54872 |

The test images used below are from this **held-out dataset split**, not independently acquired external photographs. The model is a trained detection baseline, not proof of safety compliance or reliable operation in a new environment. Optimizer details absent from the run metadata are not invented.

## Journey audit and verified workflow

| First-time user stage | Navigation and observed behavior |
| --- | --- |
| Sign in; create/select project | Existing protected sign-in and Projects remain. Project details now provide a contextual next step. An unauthenticated dataset request returned 401 in isolated verification. |
| Import dataset; inspect statistics, classes and annotations | Import action retains project context. Demo setup reuses the validated READY dataset. Authenticated test-split explorer returned actual images and annotations. |
| Select base model; configure experiment; train or reuse | Training Studio retains base weights, preflight and training controls; contextual link carries project/dataset. The demo uses the verified 50-epoch model without retraining. A fresh training run is optional, not needed for presentation. |
| Review history and evaluation | Evaluation page loaded the demo model with the saved validation and held-out test artifacts. The overview shows the split distinction and links to detailed curves. |
| Choose model for inference | Quick Test deep link selects the trusted model; readiness checks verified its local checksum, architecture and ordered mapping. |
| Configure Knowledge Base; records; associations | Repeated setup produced exactly five fields, 13 records and 12 class associations with no duplicates. Class records are labeled illustrative; the asset identifier is fictional. |
| Real Quick Test; inspect links; save; reopen | Two held-out JPEGs produced **10 and 13 detections** in isolated CPU API verification. Boxes had finite pixel coordinates. Class associations resolved to demo class records. Both results were saved and reopened. |
| Manual identifier; historical metadata | A forklift detection in the second image matched `DEMO-FORKLIFT-001` only after explicit manual entry. The saved link snapshot kept its original record name after that record was edited in the isolated clone. |
| Multiple images and export | A two-image Analysis Job completed and its Results page loaded. Saved Results rendered controls for prediction JSON, prediction CSV and Knowledge Base CSV. The client export formatting has existing unit coverage; clicking and downloading those controls still needs owner visual acceptance. |

The isolated verification also rejected a write from an untrusted origin (403). The real inference jobs returned class names, coordinates, confidence, counts, device and timing data used by the viewer. The owner should verify actual visual box alignment and downloaded files in the browser. No automated visual acceptance claim is made.

The complete authenticated test was run by `node node_modules/tsx/dist/cli.mjs scripts/verify-academic-demo.ts`. It made a consistent SQLite backup to an ignored clone, referenced the original large dataset and run without copying them (verification only read those source files), hardlinked the small source checkpoint, applied demo setup **twice**, started FastAPI and a production Next.js server on temporary loopback ports, and used temporary credentials only inside the clone. It stopped both services afterward. The clone is intentionally retained for inspection:

- `prisma/demo-verify-3e1685366f2a42e2b6b629c099776b87.db`
- `storage/demo-verify-3e1685366f2a42e2b6b629c099776b87/`

The original database still has 1 project, 4 datasets, 4 models, 7 jobs, 0 Knowledge Base records and 0 projects with the demo slug. No original dataset, model, job or result was removed. The retained clone and its junctions are ignored local test artifacts; do not include them in Git or a transfer package.

## Automated checks

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 17 files, 44 tests passed, including new project journey and Knowledge Base deletion guard cases |
| `ai/.venv/Scripts/python.exe -m pytest ai/tests -q` | 16 passed; one upstream Starlette/httpx deprecation warning |
| `npm run build` | Passed, Next.js 16.5.1 production build |
| Isolated authenticated real inference | Passed: 10 and 13 detections on two held-out images, two-image batch completed, class and manual links, saved snapshots, project/dataset/evaluation/result pages |

## Setup, startup and transfer

No migration or dependency installation is needed for this milestone if this checkout is already installed. On Windows, from the repository root, run `npm.cmd run import:phase2` only if the verified experiment has not been imported, `npm.cmd run demo:setup` to preview, then `npm.cmd run demo:setup -- --apply` when the owner wants the separate demo project. Start with `npm.cmd run start:local` and sign in at `http://localhost:3000/sign-in`. On Pop!_OS use the equivalent `npm run ...` commands after following README's CPU installation and full artifact transfer instructions. `demo:setup` shares the imported dataset and run; the target must retain those files. Do not transfer `.env`, accounts, sessions or the source SQLite database. A portable model package alone supports inference after explicit validation but does not include dataset images or Knowledge Base records. The [guide](../academic-demo-guide.md) describes the full transfer, optional package-only path and CSV/field/association procedure for another domain.

## Remaining acceptance and limits

- [ ] Owner performs the 17-step browser journey on Windows, including visual layout, box placement, image previews, save/reopen and actual JSON/CSV file downloads.
- [ ] Owner confirms the optional `--apply` action in the desired local database and checks persistence after restarting both services.
- [ ] Owner tests the Pop!_OS CPU installation, import, model readiness and inference on the actual Intel workstation; no Linux hardware claim is made from Windows verification.
- [ ] Owner tests a newly acquired external image before making any claim about performance outside the prepared dataset.
- [ ] Owner reviews whether further empty-state or workflow wording is needed after observing the live interface.

The demo's Knowledge Base content is instructional, not authoritative equipment data. The 50-epoch model's held-out result is measured on a split carved from the original validation set. The project package does not transfer historical jobs or Knowledge Base snapshots. No new domain was downloaded or trained; its owner-driven process is documented in the guide. No commit or push was made.
