# Phase 3 — Full platform QA and release review

**Assessment: NOT READY.** The local origin blocker was fixed, real CPU/CUDA inference and an isolated manual identifier workflow were verified, and automated checks pass. A fully automatic OCR-to-record match was not demonstrated, authenticated browser acceptance is incomplete, the Pop!_OS workstation was not tested, and required source/migrations remain untracked. This is not release approval.

## Baseline and preservation

- Branch `main`; pre-existing tracked modifications and many untracked files were present. No files were staged during this pass, and no commit, tag or push was made. Port 3001 was serving LocalVision and port 8000 its engine; no process on port 3000 was modified.
- `prisma migrate status` reported **7 migrations, schema up to date**. No migration was added in this pass. The existing backup `storage/backups/localvision-platform-management-2026-12-24T11-16-27-770Z-45f386b3-e64b-4ce2-ae29-c86b369b3c3e.db` passed read-only SQLite `quick_check`; SHA-256 `ec5e0af842a8c69857f86311b00be1a102385495809de3e8ff074456c1c85830`. It predates this pass and is not a new backup. A fresh temporary SQLite database was created from all seven migrations for the isolated integration test; owner records were not reset or used for fictional records.
- Windows: Python 3.11.9, PyTorch 2.7.1+cu128, CUDA runtime 12.8, Ultralytics 8.3.253, FastAPI 0.168.3, Tesseract 5.4.0, RTX 3070 Laptop GPU with 8 GiB. CUDA was available. Node/Next application uses Next.js 16.5.1 and React 19.3.1.
- Santu and Esmeralda model records are validated and passed the local manifest/checksum/class-mapping readiness checks. Both 50-epoch experiment artifacts and their respective datasets are present. Santu was additionally loaded through the engine's model validation endpoint in an isolated test storage root. The original weights were hard-linked into that root; model and image bytes were not altered.
- The ignored local `.env` was deliberately adjusted from `BETTER_AUTH_URL=http://localhost:3000` to `http://localhost:3001` and `WEB_PORT=3001` to match the running LocalVision instance. No credential values were changed. The local dev service reloaded its environment. Set these two values together on each computer; defaults in `.env.example` remain 3000.

## Defect fixed: local origin mismatch

Before the fix, fake invalid sign-in requests from `http://localhost:3001` and `http://127.0.0.1:3001` both returned 403 `INVALID_ORIGIN`, while `http://localhost:3000` reached credential validation. After aligning the local configuration, both 3001 origins returned 401 `INVALID_EMAIL_OR_PASSWORD`; port 3000 and `http://untrusted.invalid` returned 403 `INVALID_ORIGIN`. This uses deliberately nonexistent credentials and is not a successful sign-in test. Better Auth origin/CSRF checks remain enabled.

`scripts/start-local.mjs` now checks that a configured loopback `BETTER_AUTH_URL` port matches `WEB_PORT` before starting either service. A focused test covers both loopback hostnames and a mismatch; a separate Better Auth test checks allowed and rejected origins. `docs/installation.md` explains the 3001 configuration. Separate manual Next.js launches must also use the same port.

## Real Santu detection, OCR and isolated knowledge workflow

An isolated engine root at `storage/phase3-qa-c49292f9448a/` used the real locally trusted Santu checkpoint and held-out vehicle image. The checkpoint passed engine validation as object detection with ordered classes `license-plate`, `vehicle`. Engine-token omission was rejected. CPU inference on the real image plus a generated white blank completed with **4 and 0 detections**, respectively. CUDA inference on the same vehicle image completed with 4 detections. The plate detection confidence was **0.9267 CPU / 0.9245 CUDA**. Tesseract saw the detected plate crop and returned **`! GLENIE |`**, OCR confidence **0.5167 CPU / 0.6139 CUDA**; the vehicle association was `associated` to detection 1. The characters `GLENIE` were visually checked against the crop in the previous investigation; surrounding punctuation is an OCR error. Detection confidence, OCR confidence and geometric association are different signals; no independent association confidence is reported.

Neither OCR confidence reached the existing 0.70 automatic lookup threshold. No threshold or text was changed to force an automatic match. Previous exploratory outputs covered 35 test and 45 training images, with 97 total plate observations and **zero OCR observations at or above 0.70**; that is a sample observation, not OCR accuracy. Three other visually readable crops reproduced unreadable output under the current PSM 7; details and alternate OCR errors are in the Phase 1 report.

The newly added `tests/phase3-real-workflow.test.ts` consumed the actual CPU predictions and OCR output, with real model detections and real Tesseract already performed. It used a fresh migrated SQLite database and **fictional** records in two projects. The application linking logic did not automatically match the low-confidence OCR; the reviewed manual correction `GLENIE` matched only the intended project's fictional record. A manual link was saved; editing and archiving the source record did not change the saved snapshot. Original detection/OCR JSON remained unchanged, and a new Node process reopened the saved snapshot. **Authorization was mocked in this in-process route test**; it is not a browser or authenticated HTTP test. The test runs only when `LOCALVISION_PHASE3_PREDICTIONS` points to the isolated real output; ordinary test runs skip it. Earlier real authenticated HTTP Quick Test/manual-save/reopen evidence is documented in `vehicle-plate-dataset-comparison.md`, but was not rerun here.

The isolated engine returned a failed job for a malformed image and cancelled another job; observed worker PIDs had exited. A fresh engine TestClient process reopened the storage and saw completed/failed/cancelled states intact, then completed a later CPU prediction with 4 detections. This is a local test-process restart, not a restart of the owner's running engine. The existing design loads a model per worker job; successful/failed/cancelled worker exit was observed, but no GPU memory-release figure is claimed. Engine offline behavior was checked by pointing a separate health client at an unused local port; it reported unavailable. The owner's running service was not stopped.

Fixture tests cover multiple vehicle association, ambiguous and unmatched cases, project-scoped identifier matching, OCR unavailable, edited/archive snapshots and CSV escaping. Those fixture tests are not real multi-car inference. A suitable real high-confidence OCR match and full automatic lookup remain unverified.

## Evaluation evidence

Metrics are detection metrics, not OCR accuracy; the held-out test sets contain different images and class distributions and are not a controlled common-image comparison.

| Model | Split | Precision | Recall | mAP50 | mAP50–95 |
| --- | --- | ---: | ---: | ---: | ---: |
| Santu | Validation | 0.8956 | 0.8072 | 0.8796 | 0.6710 |
| Santu | Held-out test | 0.8483 | 0.7961 | 0.8626 | 0.6842 |
| Esmeralda | Validation | 0.9343 | 0.9175 | 0.9633 | 0.6727 |
| Esmeralda | Held-out test | 0.8760 | 0.8544 | 0.9117 | 0.6315 |

## Route and feature matrix

| Route or feature | Evidence in this pass | Status |
| --- | --- | --- |
| Sign-in, session and sign-out | Actual invalid-origin/invalid-credential HTTP checks; isolated Better Auth test covers successful sign-in, session, sign-out and disabled registration. | Pass for listed checks; successful sign-in was isolated, not browser. |
| Project create/scoping, datasets, ZIP and labels | Existing isolated tests exercise schema, project scope, paths, ZIP validation and bounding-box math. Real Santu/Esmeralda data and mappings inspected from application records/artifacts. | Automated/inspection pass; actual authenticated import and project UI not retested. |
| Model Registry and Evaluation | Real local trust checks and stored separate validation/test metrics inspected; model task loaded by isolated engine for Santu. | Pass for artifact checks; registry and charts not visually checked. |
| Prediction, Quick Test, Jobs, Results | Real engine CPU/CUDA, blank, failure, cancel and subsequent success; real predictions plus fictional DB record in isolated in-process test. | Partial: authenticated web upload, visible progress, export and browser save/reopen remain unverified. |
| Knowledge Base, OCR, corrections and snapshots | Isolated real-output manual lookup and fresh-process reopen; fixture tests cover ambiguous associations, unavailable OCR and project boundaries. | Partial: no verified automatic OCR match or real multi-car browser demonstration. |
| Dashboard, Projects/detail, Datasets/detail/Explorer, Classes, Training Jobs/detail and base models, Model Registry, Evaluation/Compare, Prediction Jobs, Quick Test, Image Sources, Image Library, Results/detail, Knowledge Base, Settings, System Status | Source inventory and previous Phase 2 report; unauthenticated HTTP redirects verified for representative routes. | Authenticated rendered states, dialogs and navigation unverified in this pass. |
| Viewer wheel, pan, opacity, filters, zoom, thumbnails, full-screen | Phase 1 jsdom and geometry tests included in full Vitest run. | Actual browser visual alignment, wheel isolation, touch/keyboard and responsive layouts unverified. |
| Linux/Pop!_OS | Installation and update instructions reviewed; CPU profile documented. | Actual target workstation and Intel Iris CPU inference not tested. |

The available in-app browser previously reached sign-in without an authenticated session. This pass also inspected available browser surfaces; interaction with the owner's Chrome window was interrupted because user input was detected, so it was not used further. An earlier attempt to launch a separate isolated browser-preview server was rejected as blocked by policy; no browser security restriction was bypassed. No authenticated screenshots, desktop/laptop/mobile visual checks or light/dark checks were captured in this pass.

## Automated checks

- Full Vitest with `LOCALVISION_PHASE3_PREDICTIONS` set to the real CPU output and local Tesseract configured: **28 files, 70 tests passed**. The real-output test uses mocked management authorization and a fictional temporary SQLite database. When the environment variable is absent that test is explicitly skipped.
- Full Python: **24 passed**, including installed Tesseract on a generated fictional plate; one existing Starlette/httpx deprecation warning.
- Typecheck: initial run found two TypeScript errors in the new test's assignment to readonly `NODE_ENV`; fixed by using Vitest's test environment, then passed. Focused origin/startup tests passed after that correction. ESLint and production build passed.
- Prisma status: seven migrations found, schema up to date. Fresh isolated schema creation was exercised by the real-output test. No owner migration applied.

## Security and publication review

Local auth uses Better Auth with public registration disabled, a minimum 12-character password and origin checks. Protected pages redirected unauthenticated requests to sign-in; selected API endpoints returned 401. File-serving code checks project/storage relationships and path containment; isolated fixtures exercise traversal rejection. ZIP fixtures exercise invalid paths and annotations. Model readiness checks status, a local trusted manifest, checksum, class mapping, architecture and task before inference. CSV fixtures test spreadsheet formula escaping. These checks do not establish an external security audit, penetration test or per-user project ACL: the current local workspace relies on authenticated access and project-scoped relationships.

`.gitignore` excludes `.env`, SQLite files/backups, storage, virtual environments, datasets, archives and weights; `.env.example`, package lock, Prisma schema and dependency definitions are tracked. No files are staged. A scan of 274 tracked/nonignored candidate files found no files over 5 MiB or common model/database/archive binary extensions; credential-like patterns were confined to explicit test fixture values. This limited pattern scan cannot prove the absence of secrets. Absolute workstation paths occur in historical reports and installation examples and should be reviewed for privacy and portability before publication.

Crucially, three required migration directories (`20261221180000_platform_management`, `20261222145557_knowledge_base_linking`, `20261222150000_knowledge_model_class_map`) and many source, test and report files are currently **untracked**. A commit of tracked files alone would omit them and break a fresh installation. Review the entire GitHub Desktop Changes list and include necessary source and migrations while excluding ignored local data; do not commit or publish until the owner chooses. No automatic Git staging or history change was made.

## Remaining issues and owner acceptance

1. **High:** authenticated browser journey, screenshots, responsive/light/dark coverage, wheel/zoom/pan/opacity interactions and save/reopen have not been visually verified in this pass. The available browser session was not authenticated.
2. **High:** real automatic OCR-to-Knowledge-Base matching is not demonstrated at the existing threshold. Manual correction worked in an isolated test; real OCR may be unreadable or inaccurate.
3. **High:** publication set is incomplete until required untracked files and migrations are reviewed and deliberately included.
4. **Medium:** actual Pop!_OS installation and Intel CPU inference are pending; no Linux performance or compatibility pass is claimed.
5. **Medium:** some legacy Classes aggregate counts can report zero for unreadable historical statistics, as recorded in the Phase 2 report. Some other dialogs still need keyboard/touch acceptance.
6. **Low:** existing Starlette/httpx TestClient deprecation warning; Esmeralda ZIP exceeds the current web import size limit.

Follow `docs/platform-owner-acceptance-checklist.md`. Do not expose the local `.env`, databases, private records or model/dataset artifacts in Git. **NOT READY.**
