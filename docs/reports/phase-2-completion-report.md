# Phase 2 implementation report

## Phase 1 closure

Authentication was verified against a unique temporary SQLite database, never the application database. The automated check creates a temporary administrator, verifies successful and unsuccessful password login, persistent session lookup, sign-out, and disabled public registration. It disconnects and deletes the temporary database after the test. No administrator credentials are committed or exposed to client code.

## Implemented in this delivery

- Added a non-destructive `20261214205631_phase2_platform_core` Prisma migration with project-scoped datasets, dataset versions, classes, models, hierarchical sources, image batches/images, knowledge-field foundations, and activity records.
- Added protected project API CRUD and a functional projects page for creation and archiving.
- Added protected YOLO ZIP import. It keeps immutable per-version class indexes, stores validation and statistics JSON, normalizes archive content under local dataset storage, and imports project-level classes without domain-specific code.
- Completed the dataset workflow UI: import, list of versions, version detail, immutable original index mapping, split/object statistics, validation findings, and protected annotated image previews rendered from the original YOLO coordinates.
- Added safe dataset-version deletion with model dependency checks and storage cleanup.
- Added YOLO validation for YAML class definitions, class-count disagreement, external/absolute paths, supported images, corrupted images, train/validation split availability, empty negative label files, malformed annotations, invalid class IDs, normalized/bounded boxes, archive file count, and archive size.
- Added protected catalog endpoints for classes, sources, custom knowledge fields, opaque model registration, and multiple image uploads with dimensions, SHA-256 duplicate detection, and local storage.
- Added dashboard-safe data models and activity logging hooks. The AI engine remains unavailable and no inference/training was introduced.
- Replaced dashboard placeholders with live SQLite counts, storage state, recent activity, and the explicitly disconnected AI-engine state.

## Supported dataset layouts

Archives with a `data.yaml` at any safe internal path are accepted. Images are detected recursively for `jpg`, `jpeg`, `png`, `webp`, and `bmp`; labels follow the common `images` → `labels` replacement convention. Roboflow-style `train`, `valid`/`val`, and `test` directory names are recognized. Train and validation splits are required; test is optional.

## Security

All new routes require Better Auth server sessions. Archive paths are checked before extraction, external configuration paths are rejected, model artifacts stay `REGISTERED` and unverified, and image/model data is stored outside public directories. Project foreign keys and unique constraints prevent cross-project record collisions. Dataset deletion and authorized file retrieval UI are not yet implemented.

## Actual verification

- `npm run db:migrate -- --name phase2_platform_core` — passed; migration created and applied.
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — passed: 3 files, 6 tests (storage path security, isolated authentication, YOLO validation).
- `npm run db:deploy` — passed; 2 migrations found, no pending migrations.
- Fresh `npm run build` — completed its build lock lifecycle; `BUILD_ID` and `server/preview-props.json` were created after the lock cleared. The initial tool stream ended after TypeScript because the command wrapper’s 30-second collection window elapsed, not because a build lock remained.

## Incomplete Phase 2 requirements

The following are represented in the schema and protected API foundation but still require their complete management UX and dedicated verification: editing/deleting projects, active-project switcher, class editing, model listing/editing, source/image/knowledge-base user interfaces, knowledge records plus JSON import/export, pagination/search UI, and Playwright workflow tests. Therefore this report does **not** claim Phase 2 is complete and Phase 3 must not begin.

## Decisions

Used `adm-zip`, `yaml`, and `image-size` as lightweight local-only dependencies. Dataset versions preserve the original numeric class index mapping in JSON; later class edits cannot rewrite historical mappings. ZIP entries are not allowed to escape their version directory.

## Manual test

1. Run `npm run setup` and create the administrator as described in `README.md`.
2. Sign in, create a project at `/projects`, then open `/datasets`.
3. Upload a small YOLO ZIP containing `data.yaml`, train/validation images, and labels.
4. Confirm import status is `READY` only when validation has no errors; inspect the database record for the full report until the detail UI is added.
5. Use `POST /api/projects/{projectId}/catalog` while authenticated to exercise catalog types (`class`, `source`, `field`, `model`, `images`).
