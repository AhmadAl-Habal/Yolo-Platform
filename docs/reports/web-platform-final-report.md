# LocalVision AI web platform handover

## Final status

Phase 2 has a working reduced MVP for projects, YOLO dataset versions and previews, protected file access, and create-oriented catalog APIs. Phase 3 integration readiness is implemented as typed contracts, persisted job drafts, and disabled training/analysis UI. No Python, AI runtime, training, inference, fake detections, or model execution exists.

## Working workflows

- Local administrator authentication, persistent session, logout, and anonymous protected-route/API rejection.
- Project creation and archive.
- ZIP import of generic YOLO datasets, validation, immutable class-index mappings, stored version statistics, error/warning review, and protected annotated image previews.
- Opaque model-artifact registration API for PyTorch, ONNX, and OpenVINO metadata.
- Multi-image upload API with dimensions, SHA-256 deduplication, batches, protected retrieval, and safe record/file deletion.
- Class, source, and custom knowledge-field creation APIs and focused MVP forms.
- Training and inference configuration drafts stored in SQLite; execution controls disabled while the engine is disconnected.

## Database and files

Migrations: `20261214230000_init`, `20261214205631_phase2_platform_core`, and `20261214215942_phase3_job_foundation`. Runtime files are below `storage/files`: datasets by immutable `{datasetId}-{version}`, model artifacts by project ID, and uploaded images by project ID. The application database remains `storage/localvision.db`; it was never reset.

## AI integration handover

The future engine contract is [documented](../ai-engine-contract.md). Next.js remains owner of users, projects, SQLite writes, storage authorization, job drafts, and orchestration. The Python service must only perform computation through localhost HTTP endpoints, return validated contract data, and never consume arbitrary client paths or directly write the application database. Its first implementation must consume the normalized dataset-version directory and immutable `classMappingJson`.

## Actual verification

- `npm run typecheck`: exit code 0.
- `npm run lint`: exit code 0.
- `npm test`: exit code 0; 3 test files and 6 tests passed.
- `npm run db:deploy`: exit code 0; 3 migrations, no pending migration.
- `npm run build`: exit code 0. The complete webpack output generated all 17 static pages and listed all dynamic protected routes. The previous Next build-lock issue was resolved by waiting for the active build to release its lock; no active lock was deleted.

## Security checks

Authentication tests use a temporary database, not the application database. Public registration is disabled. Dataset archives reject unsafe paths; previews are approved paths from stored dataset metadata. Image access requires a server session and uses database IDs, not client-supplied filesystem paths. Model files are opaque and explicitly unverified. Runtime data and secrets are outside public routes and ignored by Git.

## Deferred MVP items and limitations

The catalog forms are intentionally create-focused: model/source/class/image listing, editing, and pagination need further UI work; source nesting selection and knowledge-record value editing are not complete. Project switching and permanent deletion are also deferred. Playwright smoke coverage is not implemented; browser binaries and an isolated seeded UI environment were not configured. These are web UX/testing follow-ups, not blockers to the Python computation boundary, but they mean Phase 2 should be reviewed rather than described as fully feature-complete.

## Startup

Run `npm install`, configure `.env`, then `npm run setup`. Supply `ADMIN_EMAIL` and `ADMIN_PASSWORD`, run `npm run admin:create`, then run `npm run dev`. For production, run `npm run build` then `npm run start`.

## Next coding agent: Python AI engine

1. Implement the endpoints and Zod-equivalent schemas in `docs/ai-engine-contract.md` on localhost only.
2. Read dataset paths and mappings from the existing Next.js job payload; do not open SQLite for writes.
3. Return real job state/progress, artifact checksums, evaluation metrics, and inference boxes in normalized YOLO-compatible coordinates.
4. Validate artifacts before Next.js permits training/inference actions. Support CUDA training and CPU fallback; model conversion/export remains a future engine responsibility.
