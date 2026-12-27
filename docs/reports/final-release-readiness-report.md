# LocalVision AI: final release readiness assessment

**Assessment:** 22 December 2026 · **Target:** proposed v1.0.0 · **Branch:** `main` · **Recommendation:** **READY FOR OWNER ACCEPTANCE**. This is not a release approval, Git commit, tag or publication.

## 1. Executive summary

The Windows release candidate passed the full existing automated suites, production build, fresh isolated migration and administrator bootstrap, focused browser review, isolated API demo workflow, and real two-image CPU/CUDA inference with the trusted 50-epoch checkpoint. This pass fixed a ZIP extraction safety gap, misleading saved-result count, a dead historical dataset ZIP action, and mobile navigation behavior. The owner must complete full browser and actual Pop!_OS acceptance before v1.0.0 publication.

## 2. Current architecture

Next.js 16.5.1 and React 19 provide the authenticated UI and protected routes. Better Auth, Prisma 6 and local SQLite store accounts, projects, metadata, jobs and result snapshots. A token-protected FastAPI service runs YOLO11 through PyTorch/Ultralytics. Files under ignored `storage/files` hold datasets, weights, images, evaluation plots and inference outputs. The two services bind to local loopback. The Python engine does not write the application database.

## 3. Feature inventory and scope of review

Implemented areas include sign-in and restricted sign-up; Dashboard; project creation, editing, archive and guarded deletion; YOLO dataset version import, preflight, Explorer and management; stable class mapping/colors; source and image library management; official base-weight management; four Training Studio initialization modes and monitoring; model trust, rename and portable packages; validation/test Evaluation and comparison; Quick Test and Analysis Jobs; saved Results with JSON/CSV export; project Knowledge Base and explicit class/manual linking; Settings and System Status. The academic demo setup is an optional idempotent separate project. The code, existing milestone reports, schema, startup scripts, current Git state and representative UI were reviewed. The checklist records workflows not exercised end to end in the browser.

## 4. QA findings by severity

| Priority | Finding | Disposition |
| --- | --- | --- |
| P1 | ZIP validation flagged structural hazards but importer still extracted the archive. | Fixed: reject unsafe names, duplicate/case-colliding names and excessive expanded size before DB upsert or file writes. |
| P2 | Results counted a failed Analysis Job as a saved result. | Fixed: list and detail require completed analysis. Failed jobs remain in Analysis Jobs. |
| P2 | Demo dataset offered original ZIP download although an older import never stored that ZIP. | Fixed: show unavailable explanation; newer uploads retain the exact ZIP. |
| P2 | Mobile navigation stayed open after choosing a page. | Fixed and browser retested. |
| P3 | IoU tooltip said the inference starting value was 0.45 while Quick Test uses 0.70. | Corrected. |
| Acceptance | Actual Pop!_OS execution, full owner visual workflow, real interrupted-run resume, installation on a fresh Windows CPU machine. | Pending; see sections 6, 9, 10 and the checklist. |

No new schema change was needed for these fixes. No new training was run.

## 5. Defects fixed and verification

`src/server/datasets/yolo.ts` now rejects path components unsafe on Windows/Linux, case collisions and declared entries over 64 MiB or 2 GiB total. `src/server/datasets/service.ts` stops structural failures before creating an extracted version; the import route rejects uploads over 512 MiB. A focused ZIP regression test passes, as do existing Roboflow-layout tests. This is a bounded safety improvement, not a claim that arbitrary decompression is safe to perform outside the importer. The Results query excludes non-completed jobs, and the detail route is configured to return 404 for them. Dataset management checks whether `original-archive.zip` exists before showing its action. The responsive menu closes on navigation. The browser retest saw exactly five completed saved results, the closed mobile menu on the destination page, and the unavailable ZIP explanation for an older version.

## 6. Remaining defects and gaps

No unresolved P0/P1 defect was found in the reviewed paths. Long running base-weight installation/cancel, real interrupted-run resume, every CRUD/delete warning, all browser exports and all viewport combinations were not fully exercised in this pass. A previous Windows worker-log lock left isolated verification directories; they are ignored by Git and were not force deleted. Earlier imported dataset archives are unavailable byte-for-byte. A Starlette/httpx deprecation warning appears in Python tests. These are disclosed in [known limitations](../known-limitations.md); discovery of an acceptance failure should change the recommendation.

## 7. Automated and database results

| Check | Actual result |
| --- | --- |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd test` | 17 files, **45 tests passed** |
| `ai/.venv/Scripts/python.exe -m pytest ai/tests -q` | **16 passed**, one upstream deprecation warning |
| `npm.cmd run build` | Passed; 27 static pages generated, dynamic routes built |
| `npx.cmd prisma migrate status` | **7 migrations**, local schema up to date |
| Fresh isolated SQLite | All 7 migrations deployed; `admin:create` succeeded and status was up to date |
| `git diff --check` | Passed (Git printed only Windows line-ending notices) |

The fresh database was `prisma/qa-fresh-20261222.db`, which is ignored. The owner database was queried for migration status only and was not reset or migrated during this final pass.

## 8. Real AI and data integrity

The existing Construction PPE run `yolo11n-20261220T010343Z-a5f66c2a` reports `completed`, 50 completed epochs, 2,755.16 seconds, YOLO11n, 640 px, batch 8, workers 2, CUDA, AMP, patience 15, seed 42. Dataset split counts are 800/100/100 images and 11,902/1,484/1,477 annotations; 12 ordered classes are retained. The local ZIP SHA-256 is `ed6009633901fb2ca6c8ba11953e54d27683d789a0a70b423b8ccf1a759c5c7b`; the trusted `best.pt` SHA-256 is `b3647b1ac39e3519d02a58deab712dd4826db667815cd3ad724d170d84f2a553`.

| Split | Precision | Recall | mAP50 | mAP50–95 |
| --- | ---: | ---: | ---: | ---: |
| Validation | 0.89553 | 0.66748 | 0.748995 | 0.543718 |
| Held-out test | 0.862717 | 0.700092 | 0.766891 | 0.548717 |

These are stored evaluation values, not new scores. Two actual held-out JPEGs were run through standalone inference on both CUDA and Windows CPU with confidence 0.25 and IoU 0.70. Both devices returned **10 and 13 detections**, with matching class sequence, 23 confidence/box records within image bounds, structured `results.json` and two annotated PNGs each. CUDA reported 295.5 ms image processing and 7.28 s whole invocation; CPU reported 227.1 ms image processing and 1.53 s whole invocation. These single-run figures include different startup/device behavior and are **not** a stable benchmark. Paired output boxes differed by up to about 19.85 pixels in this check; exact floating-point equality is not expected. Files are under ignored `storage/qa-release-inference/`.

The isolated academic-demo API workflow also ran real Windows CPU Quick Tests on these images, saved a two-image analysis with 23 detections, verified class and explicit manual identifier links, retained result snapshots and reopened the saved result after a service restart. The demo's class record and fictional identifier do not alter raw model predictions.

## 9. Browser acceptance

An in-app browser reached sign-in, Dashboard, Projects, the academic project overview, Evaluation, Dataset Explorer, Training Studio, Quick Test, Results, and Settings against an isolated cloned database. Light/dark desktop and 390 px mobile views rendered; Dataset Explorer and Training Studio did not show page-level horizontal overflow. The fixed mobile menu, five-result count, and historical ZIP message were retested. A saved two-image result visibly rendered 23 detections and the interactive original-image overlay after a service restart. This was a focused visual review, not exhaustive owner acceptance. Sign-out/expiry, every form, download, popup, fullscreen and Linux browser behavior remain manual checklist items.

## 10. Cross-platform status

Windows 11 checks used the existing Python 3.11 environment, NVIDIA RTX 3070 CUDA and Windows CPU. Startup scripts choose `ai/.venv/Scripts/python.exe` on Windows and `ai/.venv/bin/python` on Linux, use path joins and local ports, and this pass observed that stopping the combined launcher closed the 3000/8000 listeners. The Pop!_OS Intel workstation was inaccessible; its install, runtime, package transfer and CPU latency are **pending actual owner verification**. Historical `run.json` retains Windows provenance paths; destination registration writes local model/dataset paths for operation.

## 11. Security review

Public registration remains disabled. Better Auth retains CSRF/trusted-origin checks, with explicit `localhost`/`127.0.0.1` support only on the configured local development port. Mutating dataset import checks session and trusted origin. Protected artifact routes and project-scoped access have automated coverage from prior milestones. The web-to-engine client requires a local token of at least 32 characters; unverified imported checkpoints are blocked from inference until explicit checksum and engine validation. ZIP paths and expanded-size checks were tightened in this pass. CSV output uses `csvCell` to quote values and prefix formula-like strings. System Status shows safe diagnostics rather than secret values. No secret value was displayed in the UI review. This review does not claim a public-network penetration test.

## 12. Database and artifact preservation

All owner SQLite data, datasets, 50-epoch weights and evaluation artifacts were preserved. Browser/API verification used an ignored cloned database and isolated storage; migration/bootstrap verification used a fresh ignored database. No schema migration, reset, destructive cleanup or retraining occurred in this pass. The importer preserves source `data.yaml`, annotations, class order and licensing metadata, and writes a separate normalized `training.yaml` for valid versions. Earlier datasets without a retained original ZIP remain intact.

## 13. Git publication readiness

Branch `main` has substantial modified/untracked milestone source and documentation and **no staged changes**. Tracked-file inspection found `.env.example`, `package-lock.json`, Python requirement profiles and tracked Prisma migrations, with no tracked `.env`, SQLite, `.pt`, ZIP, `node_modules`, `.next`, virtual environment or `storage/files`. The newer three migration directories are untracked source files and must be included when the owner stages the intended release. Ignore checks confirmed local secrets, DB, storage, weights, `.venv`, `node_modules` and `.next` are excluded. A focused source search found no hardcoded secret values; absolute Windows paths appeared in historical docs/README examples, not shared runtime source. Review the complete GitHub Desktop Changes list before the first commit. This pass made no commit, tag or push.

## 14. Startup commands

From an installed Windows clone: `npm.cmd run start:local`; from Pop!_OS: `npm run start:local`. Open `http://localhost:3000/sign-in`. The [installation guide](../installation.md) gives full Windows CUDA, Windows CPU, Pop!_OS CPU, fresh database/admin, backup/update, demo and transfer commands. For an existing DB, back up first with `npx.cmd tsx scripts/backup-db.ts` (Linux: `npx tsx ...`) before pulling migrations; then run `npm ci` and `npm run setup` using platform command spelling. Keep `.env` and `storage/files` local.

## 15. Remaining owner actions

Complete the [manual acceptance checklist](../final-acceptance-checklist.md) on Windows and Pop!_OS, including sign-in failure/expiry, all management flows, actual exports, worker controls and Linux CPU inference. Verify the transferred hashes and actual Intel latency. Review untracked migration files and all source/docs in GitHub Desktop, then decide whether to approve the proposed release. The package version is still `0.1.0`; update it to `1.0.0` and create a tag only after acceptance and explicit publication authorization.

## 16. Release recommendation

**READY FOR OWNER ACCEPTANCE.** The release candidate has no known blocker in the verified Windows paths, but it is not fully accepted because target Pop!_OS execution and comprehensive owner visual/workflow checks remain open. A failed required acceptance item should be triaged before release.
