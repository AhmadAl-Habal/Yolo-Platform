# LocalVision AI — Owner acceptance checklist

Mark each item only after observing it. The automated and engine-only checks in `docs/reports/phase-3-full-platform-qa.md` do not replace this checklist. Keep the owner's existing database, datasets, weights and results; use a clearly labeled disposable project and fictional records for write tests. Do not stop an unrelated service on port 3000.

## Start on Windows

- [ ] From the repository root, verify the AI engine and LocalVision web service are running. The current workstation's ignored `.env` has `WEB_PORT=3001` and `BETTER_AUTH_URL="http://localhost:3001"`. If either service is already running, do not start a duplicate. If both are stopped, run `npm run start:local` in PowerShell; if only the engine is stopped, run `npm run start:engine` in a separate terminal.
- [ ] Open `http://localhost:3001`, sign in using your existing administrator account, and verify sign-out and a safe invalid-login attempt. Check `http://127.0.0.1:3001` as well. Never share passwords in chat.
- [ ] Confirm System Status shows the actual engine, database and CPU/CUDA availability. With the engine intentionally stopped only when safe, verify the offline message and restart it; leave any other project untouched.

## Routes, layout and controls

- [ ] Review Dashboard, Projects and Project Overview; use a disposable project to check required fields, duplicate identifiers, archive and restore.
- [ ] Review Datasets and a dataset detail/Explorer: split counts, classes, source labels, validation errors, pagination, retry and annotated preview. Use a small invalid ZIP fixture for error feedback; do not replace an existing dataset.
- [ ] Review Classes, Training Jobs, the embedded base-model registry and a training-job detail. Check Balanced Training, CPU-Compatible and back, manual device override, automatic preflight and the four training charts. Use only Quick Smoke Test on a small QA dataset for a live start. See [owner acceptance steps](reports/owner-acceptance-refinement-report.md).
- [ ] Review Model Registry, Evaluation and Compare Models. Confirm Santu and Esmeralda are validated, classes and dates look right, and validation and held-out test are separate. Their test sets differ; their scores are not a controlled same-image comparison.
- [ ] Review Prediction (`/analysis-jobs`), Quick Test, Image Sources, Image Library, Results, Knowledge Base, Settings and System Status. Check empty, loading, failed and offline states where safe.
- [ ] At desktop, laptop and narrow mobile sizes in light and dark themes, check readable text, focus indicators, menus, dialogs, sticky header/sidebar, long pages, scroll behavior and horizontal overflow. Emulated viewport checks are not physical-device checks.

## Real prediction and identifier workflow

- [ ] Open **Projects → Vehicle & Plate Comparison → Start Prediction**. Choose Santu and a real held-out image; verify displayed model classes and selected CPU or available CUDA. Review upload and inference status separately.
- [ ] Run one image and a small batch, including a blank image. Verify the no-detections state, counts, confidence and selected device. Test invalid input, cancel an active job, then run a subsequent prediction.
- [ ] In the viewer, test previous/next, thumbnails, zoom in/out, fit, actual size, pan and expanded view. The mouse wheel over the image must not scroll the page; scrolling outside it should work. Confirm boxes stay aligned at zoom and resize, class and confidence filters work, selection synchronizes, and **Display options → Fill opacity** works at 0%, 20% and 80%.
- [ ] Inspect a plate crop, original OCR text and OCR confidence separately from detection confidence. Check geometric association and whether it is ambiguous or unmatched. Manually verify the characters from the image before using a lookup. Do not assume OCR is correct, and do not lower the threshold merely to force a match.
- [ ] Use a **clearly labeled isolated demo project/database with fictional Knowledge Base records** for identifier tests. Verify project-scoped match/unmatched/ambiguous behavior and manual correction. Save and reopen the result; edit or archive the fictional record and check its historical snapshot remains stable. Keep original AI output distinguishable from manual changes.
- [ ] Check supported exports and reopen a saved result after safely restarting the relevant LocalVision service. Confirm original datasets and checkpoints remain intact.

## Pop!_OS CPU workstation

The actual Linux workstation was not tested during Phase 3. Follow `docs/installation.md` for a fresh clone, isolated `.env`, CPU dependencies, database initialization and artifact transfer; do not copy a Windows virtual environment or retrain the model. With dependencies and the transferred model already installed, from the Linux repository root:

```bash
python3 --version
ai/.venv/bin/python -c 'import torch; print("PyTorch:", torch.__version__, "CUDA available:", torch.cuda.is_available())'
tesseract --version
npm run start:local
```

- [ ] If choosing port 3001, set `WEB_PORT=3001` and `BETTER_AUTH_URL="http://localhost:3001"` in the Linux machine's own ignored `.env`. Keep credentials private. Open the matching URL.
- [ ] Select CPU, run a real image with the transferred validated model, and verify results and persistence after restart. Measure latency on this workstation rather than assuming Windows timings.
- [ ] Verify transferred dataset split/class mapping and evaluation artifacts. Preserve original Windows artifacts; do not retrain.

## GitHub Desktop review

- [ ] Review all tracked modifications and untracked source, tests, reports and the three currently untracked Prisma migration directories. Include required migration files, `package-lock.json`, dependency definitions and `.env.example` in a deliberate publication review.
- [ ] Keep `.env`, secrets, databases/backups, `.venv`, `node_modules`, `.next`, storage, datasets, uploaded images, logs and model weights out of Git. Review historical reports for workstation-specific paths. A pattern scan is not proof that every secret is absent.
- [ ] Decide when to commit and push; no automatic staging, commit or push was performed by this QA pass.

**Current assessment: NOT READY** until the authenticated visual flow, automatic OCR match or clearly accepted manual limitation, publication set and actual Linux workstation are reviewed.
