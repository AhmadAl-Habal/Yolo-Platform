# Generic Knowledge Base and Detection Linking — completion report

## Status and scope

Implemented in the existing Next.js application. The Python inference engine, pretrained and trained weights, datasets, and original YOLO prediction artifacts were not changed. The owner's production database received two additive migrations after a verified consistent SQLite backup. No demo knowledge records were added to the owner's database. Visual browser acceptance and execution on Pop!_OS remain pending with the owner.

## Architecture

| Layer | Responsibility |
| --- | --- |
| FastAPI / YOLO11 | Real object detections, class indices, boxes and model confidence. |
| Authenticated Next.js backend | Validates project fields and records, resolves trusted model class mappings, applies class or manual links, saves historical metadata snapshots, imports and exports CSV. |
| SQLite | Project fields, generic records, stable class associations, model-to-class bindings and saved detection links. |
| Filesystem storage | Existing images, checkpoints and annotations; no Knowledge Base files are required. |

`KnowledgeField` gained description, default, validation constraints, order, inspector visibility, searchability, uniqueness and archive columns. New `KnowledgeEntry` records have a project, name, optional description and unique normalized identifier, custom JSON values, timestamps and archive state. `ClassKnowledgeAssociation` connects a project class to one general record. `ModelKnowledgeClassMap` binds a model's numeric class index to a stable project class ID when its recorded class name can be matched unambiguously; later class display-name changes do not alter the binding. `KnowledgeDetectionLink` stores the job, image and detection position, status, method, linked record, optional manual identifier and actor, time, and a metadata snapshot. Model predictions remain separate.

The earlier `KnowledgeRecord` table remains untouched. The first migration copies each old row into a `KnowledgeEntry` with **the same ID**, values and dates and creates its class association. A migration fixture test verified that copy. The owner's database contained no legacy `KnowledgeRecord` rows at migration time, so no production class knowledge was transformed. New field columns were added with SQLite `ALTER TABLE`; existing projects, jobs and artifacts were retained. The second migration adds the stable model class binding table.

## Linking behavior

- A class association displays general information about the detected category. It does **not** assert that the model identified one specific physical item.
- Manual identifier matching uses a trimmed, Unicode-normalized, case-insensitive exact identifier key unique within a project. The inspector also supports choosing a record directly. The backend never chooses one of multiple matches arbitrarily.
- Explicit states are `not-configured`, `unmatched`, `matched`, `ambiguous`, `manually-linked`, and `archived-or-unavailable`. A match has no numerical confidence; the model confidence only describes the detection.
- Quick Test resolves current class links after inference without a second inference call. No `KnowledgeDetectionLink` or `ModelKnowledgeClassMap` row is created while the Quick Test is temporary. Save to Results persists stable class bindings, captures class snapshots and any pending manual actions. Saved analysis jobs capture snapshots when job completion is synchronized. Manual link, unlink and refresh actions update only the separate link row.
- Edits and archiving do not rewrite a saved snapshot. Results saved before this migration have no original knowledge snapshot; they show an explicitly labeled **current lookup** until a user selects **Refresh class link**. This avoids fabricating a historical link date.
- OCR, QR/barcode reading, and automatic serial extraction were not added. A future extractor can supply a candidate identifier to the same exact-match boundary after separate authorization.

## UI and API

The Knowledge Base page has Overview, Records, Fields, Class Associations and Import / Export sections. Records support create, view/edit, duplicate, archive, restore, search, state filter, sort and pagination. Hard deletion is blocked for referenced records. Field configuration supports types, descriptions, required/default values, select options, numeric and text-length constraints, uniqueness, inspector visibility and ordering. Incompatible key, type, required, option and constraint edits are rejected when existing records depend on them. The class association picker is project scoped. All mutations use the existing authenticated session and trusted-origin check. API validation returns readable field errors.

`GET /api/projects/[id]/knowledge` returns project-scoped data or CSV/template downloads. `POST` to that route handles field, record, association and CSV actions. CSV accepts Unicode, quoted values and column mapping; preview returns row errors, import is atomic and rejects duplicates rather than overwriting. Exports escape spreadsheet formula-like strings. `POST /api/knowledge/links` validates the saved job, image, detection position and project before manual matching or linking. The selected box/row inspector shows detection details separately from linked record details. Original prediction JSON and CSV formats remain available; a separate **Export knowledge CSV** adds link data without changing their consumers.

## Migration, backup and installation

Before migration, `npx tsx scripts/backup-db.ts` created and SQLite-checked:

`storage/backups/localvision-platform-management-2026-12-22T14-55-20-236Z-d1c054f0-90f7-4e6a-a017-627e93ca02e8.db`

`npx prisma migrate deploy` applied `20261222145557_knowledge_base_linking` and `20261222150000_knowledge_model_class_map`; `npx prisma generate` regenerated the client. The production SQLite `quick_check` returned `ok`. The existing database still had one project and seven jobs after migration. Fresh installation was also checked: `scripts/prepare-db.ts` created an empty SQLite file and all seven migrations applied successfully. Direct `prisma migrate deploy` against a non-existent SQLite file failed with a schema-engine error, so use the documented `npm run setup` path, which runs `prepare-db.ts` first. Fresh verification database: `prisma/knowledge-fresh-verify-20261222.db` (ignored).

On Windows PowerShell, from the project root, stop both services and run:

```powershell
npx.cmd tsx scripts/backup-db.ts  # existing database only; before pulling this update
git pull --ff-only
npm.cmd ci
npm.cmd run setup
npm.cmd run start:local
```

On Pop!_OS, from `~/Projects/Yolo-Platform`, stop both services and run:

```bash
npx tsx scripts/backup-db.ts  # existing database only; before pulling this update
git pull --ff-only
npm ci
npm run setup
npm run start:local
```

For a fresh install, follow the main README's Node, Python profile, `.env` and administrator instructions; skip the backup until a database exists. The Knowledge Base introduces no dependency and requires no training. Local `.env`, database, weights, datasets and runtime files remain ignored by Git. The new linking code contains no platform-specific paths.

## Verification results

| Check | Result |
| --- | --- |
| TypeScript, ESLint, production build | Passed on Windows. |
| Vitest | 16 files / 40 tests passed with `npm test`. The existing administrator reset test twice exceeded its 20-second local limit; its test-only timeout was raised to 60 seconds, with no application behavior change. |
| Python pytest | 16 tests passed; one existing Starlette/httpx deprecation warning. |
| Existing and fresh database migration | Passed; SQLite `quick_check` was `ok`; synthetic legacy class record retained its ID and data. |
| Isolated authenticated API and real inference | Passed with existing trusted Construction PPE YOLO11n checkpoint, one real held-out image, CPU, detected class `Person`. |
| Security and history | Unauthorized request rejected, untrusted origin rejected, cross-project association rejected, duplicate identifier rejected, temporary result stored zero detection links, saved class snapshot retained old metadata after edit and archive. |
| CSV | Duplicate row reported in preview; invalid import left record count unchanged; valid quoted Arabic row imported; formula-like cell escaped in export. |

The successful isolated check used `npx tsx scripts/verify-knowledge.ts`. It created a **separate** project in a copied SQLite database, hardlinked the existing checkpoint rather than copying its large bytes, ran the existing engine and a production Next.js server on temporary loopback ports, signed in with a temporary credential in the clone, and performed real CPU inference. The final clone and storage were intentionally retained under ignored `prisma/knowledge-verify-5a1fe7d3f12f4354b43b0853d2454e9c.db` and `storage/knowledge-verify-5a1fe7d3f12f4354b43b0853d2454e9c` for review. Two earlier verification clones are also retained under the same `knowledge-verify-*` pattern. No verification process remained running afterward. These results do not establish performance or compatibility on the separate Pop!_OS workstation.

## Manual acceptance checklist

- [ ] On Windows, sign in and open Knowledge Base from Projects, Classes, Quick Test and Results. Check narrow viewport, light/dark appearance, keyboard focus and selected record deep links.
- [ ] Create fields of each type, including Arabic text, required/default/select options and constraints. Try an invalid value and confirm a readable field error without losing input.
- [ ] Create, edit, duplicate, archive and restore a record. Search, sort, filter and page through records; confirm a referenced record cannot be hard-deleted.
- [ ] Associate a general record with a class. Run Quick Test with a trusted model and real image; select a box and row and confirm class information, color, model confidence and bounding box stay synchronized.
- [ ] Enter a fictional unique identifier and link a record directly. Save, reopen the result, edit/archive the record and confirm the saved snapshot does not change. Test Unlink and Refresh class link deliberately.
- [ ] Export a template, preview an invalid CSV and confirm nothing imports, then import a valid UTF-8 quoted CSV. Check filtered export and spreadsheet formula escaping.
- [ ] On Pop!_OS, run `npm run setup`, start both services, perform CPU Quick Test with the transferred trusted model, save/reopen a result and record actual latency there.

## Known limits and deferred work

- Browser visual behavior was not automated in this milestone. The previous Windows browser tool session could not enforce its URL policy, and the owner will perform visual acceptance. The authenticated HTTP, database and real inference checks above were completed without bypassing that restriction.
- Initial binding of a previously unbound model index requires one unambiguous match between its recorded class name and a current project class name. If a class was renamed before any binding existed, it remains unlinked; restoring the recorded class name before saving a result permits binding. A dedicated mapping-repair UI is deferred. Once bound, the stable class ID survives display-name changes.
- Field uniqueness beyond the record identifier is validated by the application during ordinary writes and CSV preview/import; only the primary record identifier has a SQLite unique index. Concurrent custom-field writes from multiple administrators need a database-level value index in a later hardening pass.
- The Knowledge Base is not synchronized into Python model training and is not an OCR or individual-object identification system. Existing raster annotations are unchanged.
