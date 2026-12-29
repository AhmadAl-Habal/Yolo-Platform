# Interactive Vision Studio and Model Testing — completion report

## Delivery status

The code milestone is implemented. Authenticated API verification completed on Windows with the existing trusted YOLO11n checkpoint and real held-out Construction PPE images. Visual browser acceptance is **pending with the owner**: Computer Use stopped because URL policy enforcement is unavailable for the current Windows browser. No browser restriction was bypassed. Pop!_OS execution and CUDA Quick Test were not measured in this milestone.

No training, dataset download, dependency installation, database reset, migration, commit, or push was performed. The production SQLite database, existing datasets, model weights, evaluations, and historical results were not changed by the isolated API check.

## Implemented functionality

| Area | Implementation |
| --- | --- |
| Form validation | Project creation generates a stable lowercase URL identifier from the display name, including Arabic-only names; manual edit sits under Advanced settings. Project, catalog, dataset import and job submission routes now return readable validation errors. Forms keep entries after failed submission; project, catalog and dataset import forms show field-level errors. |
| Class colors and terminology | Reuses the existing persisted project class colors, editor, accessible multiline tooltip, and terminology dictionary. Dataset overlays, prediction boxes, inspector badges, and result distribution use saved colors. Existing raster artifacts remain unchanged. |
| Shared viewer | `VisionStudio` shows a large image canvas, thumbnail strip, collapsible inspector, expanded view, wheel/pointer zoom, pan, fit, actual size, reset, overlay/original modes, box/label/confidence toggles, and keyboard image navigation. Pixel-coordinate SVG boxes remain aligned to the image under resizing and zoom. Overlapping boxes cycle on click; inspector selection highlights the matching box and scrolls the row into view. |
| Dataset Explorer | Authenticated, paginated train/validation/test browsing; read-only YOLO labels, class filtering, per-image counts, dimensions, and Ground Truth wording. Both `images/train` and `train/images` layouts and Roboflow `../train/images` configuration are resolved inside the authorized dataset root. Original YAML and labels are not rewritten. |
| Results | The shared viewer explores saved prediction coordinates and existing raster annotations. Summary shows model, architecture, actual job timestamps, status, device, batch duration, totals, per-image counts, class distribution, JSON/CSV exports, and a link to the originating job. Counts are explicitly detection totals, not unique physical objects. |
| Quick Test Model | Registry action and `/quick-test` page accept one image, confidence, NMS IoU, and CPU/CUDA. It uses the existing authenticated FastAPI inference job endpoint, polls job state, displays real predictions in the shared viewer, and explicitly saves completed results. Unsaved results are hidden from normal Results and Analysis Jobs. |
| Image Library | Searchable grid/list over recent images, thumbnails, batch/source details, shared expanded preview, same-project multiselection, and a link into Analysis Jobs. Existing upload and duplicate handling remain in use. |
| Model availability | Registry displays persisted status alongside derived trust/readiness and engine connectivity. Registered imports stay unverified. A ready action requires a local trusted manifest, checksum, architecture and class mapping match, then a real engine load and `detect` task check before submission. |

## Architecture and API

- `src/lib/vision-viewer.ts` contains the YOLO-to-pixel conversion, fit/zoom math, hit testing, overlap cycling, and filtering. `src/components/vision-studio.tsx` renders the shared workspace. Dataset, Results, Image Library, and Quick Test adapt their actual stored image/box records to the same viewer contract.
- `GET /api/datasets/[id]/explorer?split=train|val|test&page=N&class=...` returns 24 authorized images and Ground Truth boxes per page. `GET /api/dataset-files/[id]?path=...` serves images only from resolved configured splits. Split directories, individual images, and labels are checked by real path against the dataset root; traversal and symlink escapes are blocked.
- `POST /api/quick-tests` validates the image and settings, model/project relation, trusted model, engine health and task, then submits an existing inference job. `GET /api/quick-tests/[id]` returns actual state, prediction data, image metadata and class colors. `PATCH /api/quick-tests/[id]` marks only a completed result as saved. Mutation routes require an authenticated session and trusted origin. Engine credentials and filesystem paths remain server-side.
- The `Job.configurationJson` field holds `quickTest`, `saved`, and optional `temporaryImageId`; the existing `Job`, `LibraryImage`, and engine artifact structures are reused. **No schema change or migration is required.** New files stay under ignored runtime storage. A newly uploaded image is reused if its project hash already exists; cleanup never deletes a reused image.
- Unsaved terminal Quick Tests become cleanup candidates after 24 hours, on a later Quick Test request. Cleanup rechecks the saved state in a SQLite transaction, retains records when a Windows worker log is still busy, and removes the temporary job, its unreferenced image, analysis artifacts, and engine job directory when the files are free. Saved jobs and referenced images are excluded.

## Verification performed

1. Final checks after the last edits passed: `npm run typecheck`, `npm run lint`, **25/25 Vitest tests**, **9/9 Python tests**, and `npm run build`. Python emitted one upstream Starlette/httpx deprecation warning. The production build emitted no tracing warnings.
2. Focused Vitest coverage checks landscape/portrait YOLO boxes, resize fit, pointer-anchored zoom, overlap selection, class/confidence/visibility filtering, Arabic slug generation, dataset path rejection, Quick Test input/expiry rules, class-color determinism, model checksum and class mapping, and existing Roboflow importer regressions.
3. Direct inspection of the existing dataset directories read real labels: Forklift train/validation/test **261/26/11** images; Construction PPE **800/100/100**. The first image of every split produced ground-truth boxes using the new explorer service.
4. An isolated HTTP verification copied SQLite consistently into a temporary database, changed only that copy's administrator password, hardlinked the existing checkpoint into temporary storage, and uploaded two real held-out images. It verified unauthenticated Quick Test access returns **401**, an untrusted mutation origin returns **403**, and invalid settings return **400**. Both CPU jobs completed: **10** and **20** detections, with engine-reported batch durations **1.17 s** and **0.66 s**. The API returned finite boxes/confidences, matching class colors, image dimensions, and per-image processing durations. Original and annotated image routes returned **200**. An unsaved result detail returned **404**; after `PATCH`, saved Results rendered with **200** and retained the viewer data. One expired unsaved job and its temporary image were removed from the isolated database; the saved result remained.
5. A subsequent check exposed a Windows `EBUSY` lock on `worker.log` immediately after the engine published completion. Cleanup was changed so that a busy engine directory causes a safe retry while preserving the database record. The automatic approval review rejected removal of the isolated files left by that failed check. The revised retry branch and tampered-manifest HTTP check were **not rerun**. The isolated files are ignored by Git at `prisma/vision-studio-verify-463fa7bbac9a4c8ba4fd0ed1c39ba45e.db` and `storage/vision-studio-verify-463fa7bbac9a4c8ba4fd0ed1c39ba45e`. They are not the production database or artifact root.

The initial model-load attempt hit the former 30-second web-client timeout. The trusted-model validation timeout was raised to 120 seconds; the next isolated HTTP run completed both real CPU inferences. This is startup/load time, not the reported inference duration.

The isolated API harness is `node --import tsx scripts/verify-vision-studio.ts`. It uses the existing installed Node/Python dependencies, a temporary SQLite backup and artifact root, a hardlink to the trusted model, and real held-out images. It never requires or prints the existing administrator password. Its later Windows retry/cleanup branch still needs a fresh run after the owner clears the isolated `EBUSY` files listed above.

## Security and preservation

All new API routes check Better Auth sessions. Quick Test mutations also verify the configured trusted origin, and model IDs are resolved to their active project on the server. The model file must be inside the project's model directory, have an authorized key, and match a trusted local manifest's SHA-256, architecture, format, and class mapping before the Python engine loads it. Imported weights in `REGISTERED` status are not deserialized. The engine confirms `detect` task compatibility. Dataset file serving accepts only configured split paths under the version's root and follows real paths to reject symlink escapes. No API response exposes the engine token or checkpoint path.

## Requirements still awaiting acceptance or future scale work

- Visual behavior in light/dark themes, narrow screens, expanded viewer, wheel zoom, pan, bounding-box/table synchronization, crop preview, keyboard focus, and touch tooltip interaction needs the owner's browser check. API verification does not prove these visual details.
- The Image Library searches and filters the newest 200 image records in the client. The current owner database had seven images, so all current records were covered. Server pagination is needed when a project exceeds that window.
- The Windows worker-log retry branch was code-reviewed and built, but the revised cleanup behavior was not exercised after the `EBUSY` finding. The isolated verification files listed above remain until the owner removes them after confirming all test processes have exited. No original artifact was deleted.
- CPU inference was measured only on the current Windows workstation. Linux CPU and Windows CUDA Quick Test require owner verification; these results do not predict their performance.
- The original raster annotation artifacts and export data remain intact. No annotation editing, model trust-on-import workflow, or full entity management was added; those belong to later milestones.

## Update and startup

No new Node or Python dependency, environment variable, or Prisma migration was added. Keep each machine's ignored `.env`, SQLite database, and `storage/files` when pulling. Existing installation instructions remain in [README](../../README.md). After pulling this code, start the current installation from the repository root:

**Windows PowerShell**

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

**Pop!_OS Bash**

```bash
cd ~/Projects/Yolo-Platform
git pull --ff-only
npm ci
npm run setup
npm run start:local
```

On Windows, pull through GitHub Desktop before the commands. `setup` applies tracked migrations but none were introduced in this milestone. The existing Python environment must already follow the CUDA or CPU profile in README; no new Python installation is needed for this update. If the transferred trained model is not yet registered on Pop!_OS, follow README's artifact transfer and `npm run import:phase2` instructions. Do not retrain.

## Owner manual acceptance checklist

- [ ] Sign in on Windows; confirm Dashboard, AI engine status, and existing data remain present. Try an Arabic project display name, inspect the generated identifier under Advanced settings, and confirm duplicate/invalid submissions keep form values.
- [ ] Check tooltip readability by mouse, keyboard focus/Escape, and touch where available in both light and dark themes.
- [ ] Open Forklift and Construction PPE datasets. Browse Train, Validation, and Test, filter by class, compare counts/dimensions to real labels, and confirm Ground Truth wording.
- [ ] In Dataset and Results, test fit, actual size, wheel zoom at the pointer, pan, reset, original/overlay toggles, box/label/confidence toggles, expanded view, thumbnails, and arrow-key navigation at desktop and narrow widths.
- [ ] Select a box and confirm its inspector row and crop; select a row and confirm its box. Test overlapping boxes, search, sort, filters, and individual/show-all/hide-all visibility.
- [ ] Check historical Results still show their model, real timestamps, architecture, original and saved raster image, per-image and batch counts, device/duration, class colors, and JSON/CSV exports.
- [ ] In Model Registry, confirm a merely registered import is unverified and cannot be tested. Run Quick Test with the existing trusted model and one real image on CPU; inspect progress, confidence, classes, boxes and processing time. Change settings and retry, then explicitly save and open the result in Results.
- [ ] Check Image Library grid/list, search, source/batch labels, large preview, and same-project multiple selection into Analysis Jobs.
- [ ] On the NVIDIA workstation, run an owner-controlled CUDA Quick Test and compare device reporting; no training is needed.
- [ ] Restart both services and confirm saved Quick Test results, model readiness, class colors and existing records persist.
- [ ] On Pop!_OS, pull the update without replacing local secrets/data, start both services, select CPU, run Quick Test using the transferred model, and record actual local latency.

The next milestone remains comprehensive entity management, Base Model Registry and generic Knowledge Base linking. It has not been started here.
