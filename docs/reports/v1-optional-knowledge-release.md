# LocalVision V1 · Optional Knowledge Base integration

## Behavior and scope

**Settings → Optional Features → Knowledge Base Integration** (الإعدادات ← الميزات الاختيارية ← الربط مع قاعدة المعرفة) starts off. The switch takes effect immediately. A single React external store reads `localvision-knowledge-integration` from local storage. Only `on` enables it. Server rendering and initial hydration omit record UI. Same-tab changes, other tabs and restored history pages refresh the preference. Storage failures leave a new browser in vision-only mode and show a message on a failed change.

Return to the same browser, protocol, host and port to keep the setting. Other profiles, cleared storage, private sessions and a different address such as 127.0.0.1 instead of localhost can have a different preference. It is shared by accounts using that browser origin. Theme and language preferences are independent.

| Surface | Off | On |
| --- | --- | --- |
| Header, mobile menu, sidebar, dashboard, Projects and Classes | Omit shortcuts, field actions and knowledge activity. Project deletion still checks all dependencies. | Show project links, summaries, fields and associations. |
| `/knowledge-base`, including project and record bookmarks | Settings link only in the page body. The manager never mounts or requests records. | Existing manager, templates, records, CSV and deep links. |
| Model Registry, Prediction and Quick Test | Model and OCR class configuration, uploads, execution and saving remain. Hidden manual links are excluded from Quick Test saves. | Project-scoped configuration and review links return. |
| Results and Quick Test inspector | Keep original boxes, crop, text, OCR engine, score, retry, JSON and detection CSV. No record panel, owner details, association controls or knowledge CSV. | Restore candidates, manual lookup, direct links, review, class links, snapshots and knowledge CSV. |

Dataset Explorer uses the shared viewer without the record inspector. No image coordinates changed. Disabling while OCR retry is pending skips the follow-up frontend lookup. The switch controls presentation, not access rights. Existing authorized server reads, job processing and saved metadata can still include knowledge data. No backend knowledge API, algorithm, permission, migration, model, project record or historical snapshot was changed for this switch.

## Evidence

- **Windows checks passed.** 89 focused Vitest tests in 13 files with two workers, TypeScript, ESLint, the Next.js production build, launcher syntax, Git whitespace checks and 5 Python device-profile tests. Windows Python 3.11.9 with PyTorch 2.7.1+cu128 completed synchronized CUDA execution on the RTX 3070 Laptop GPU. No model training or dependency installation.
- **Components and isolated tests.** Both menu variants, Settings, project page, direct record URL, server markup, off → on → off, remount, storage events, restored-page events and blocked storage. English LTR/light and Arabic RTL/dark covered in the DOM. Tests covered the OCR-only inspector, in-flight changes, errors, unreadable text, missing dependencies, class-only detections, candidate review, saved Arabic snapshot and Quick Test submission/save using simulated HTTP. Isolated database tests covered OCR settings, matching, corrections, persistence and private CSV/package import. The generated plate test used Tesseract.
- **Real, read-only checks.** Vehicle & Plate Comparison still has seven fields and one fictional record. A fresh engine call on the saved detection crop read `BBX 3499` with RapidOCR at 99.43% OCR confidence. A project lookup using existing CPU predictions returned Demo Vehicle 01 as a candidate without confirmation. Its seven values matched the previously confirmed historical snapshot. A single example cannot establish automatic identification reliability. The model package, CSV and JPEG matched their documented SHA-256 hashes.
- **Pending owner acceptance.** The in-app browser and Chrome both redirected `http://localhost:3001/settings` to sign-in. No protected browser interaction, real browser upload, restart persistence, visual spacing or physical Linux test is claimed. Sign in normally, check the [two-mode acceptance steps](../final-acceptance-checklist.md#inference-results-and-knowledge-base), then repeat on a narrow screen with the other language and theme. Reload and reopen the same browser with each setting. Confirm the saved pickup hides and restores the record while retaining its OCR reading. Use a disposable Quick Test for retry/save.

## Changed files for the switch

- `src/components/` — `optional-features.tsx`, `app-shell.tsx`, `project-context.tsx`, `project-editor.tsx`, `catalog-form.tsx`, `identifier-config-fields.tsx`, `quick-test-model.tsx`, `result-viewer.tsx`.
- `src/app/(platform)/` — the `page.tsx` files in `[section]`, `classes`, `dashboard`, `knowledge-base`, `projects` and `projects/[id]`. Copy in `src/lib/i18n.ts`.
- `tests/` — `optional-features.test.tsx`, `quick-test-language.test.tsx`, `vehicle-review.test.tsx`.
- `README.md`, `docs/installation.md`, `docs/academic-demo-guide.md`, `docs/final-acceptance-checklist.md`, [transfer guide](github-and-popos-update-readiness.md) and this report.

## GitHub Desktop

This list records the optional Knowledge Base pass. Use the [latest combined publication list](v1-owner-review.md#publication) for the owner review changes as well.

1. Select the existing private repository and `main`, fetch origin and review incoming changes. Review all 53 modified files including [the earlier cross-platform work](cross-platform-stabilization.md). Include **nine new files**.
   - `src/components/optional-features.tsx`, `tests/optional-features.test.tsx`, `docs/reports/v1-optional-knowledge-release.md`
   - `ai/install-profile.py`, `ai/tests/test_device_profiles.py`, `scripts/engine-python.mjs`, `src/lib/hardware-hints.ts`, `tests/portable-dataset.test.ts`, `docs/reports/cross-platform-stabilization.md`
2. Keep the tracked lockfile, Python requirements, `.env.example`, Prisma schema, migration lock and seven migrations. Manifest and lockfile agree. The working-tree scan found no tracked ignored paths, current secret values, private data files or case collisions. Credential-like literals were test fixtures. The tracked binaries are the existing Arabic manual and favicon. Keep the repository private. Exclude local settings, backups, databases, uploads, datasets, weights, packages, logs, environments and build outputs.
3. After owner review, choose **Commit to main**, review History, then **Push origin**. Check that the nine additions reached GitHub before updating Linux. No changes were staged, committed or pushed by the assistant.

## Existing Pop!_OS installation

After the push, finish jobs and stop the launcher with Ctrl+C. Use the actual clone directory if different. The commands assume an existing working Node installation, local dependencies, administrator, `.env` and Python 3.11 environment. Keep a private copy of settings and storage. The [full backup procedure](github-and-popos-update-readiness.md#1-preflight-and-backup--required) includes an alternative if the old checkout lacks the backup script. Stop on any error or uncommitted changes.

```bash
cd "$HOME/Projects/Yolo-Platform"
git status -sb
test "$(git branch --show-current)" = main &&
test -z "$(git status --porcelain)" &&
test -f .env &&
test -x ai/.venv/bin/python &&
./node_modules/.bin/tsx scripts/backup-db.ts &&
git pull --ff-only origin main &&
npm ci &&
npm run setup &&
./node_modules/.bin/prisma migrate status &&
npm run start:local
```

For later starts use `npm run start:local` from the clone. Keep the existing CPU or CUDA profile. Startup invokes the repository virtual environment and does not install PyTorch. The optional [OCR and profile guide](../installation.md#vehicle-ocr-on-an-existing-workstation) covers both operating systems. To deliberately switch a compatible T500 from CPU to NVIDIA with RapidOCR, stop services, run `ai/.venv/bin/python ai/install-profile.py cuda --rapidocr`, then `ai/.venv/bin/python ai/verify-cuda.py` and restart. This downloads GPU dependencies. Check System Status and the 2 GiB Low Memory preset (320, batch 1, workers 0) without starting training. The existing Windows environment has an unrelated EasyOCR dependency warning documented in the earlier report.

If the model or records are absent on Linux, follow the [private demonstration transfer](github-and-popos-update-readiness.md#transfer-the-demonstration-privately). Reuse existing data where available. Validate the trusted Santu package, configure OCR, enable the integration in the Linux browser and preview the CSV before importing missing records. Git carries code and migrations only for this workflow. It cannot transfer the browser preference or private project data.
