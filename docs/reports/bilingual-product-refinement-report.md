# Bilingual product refinement and vehicle workflow

## Executive status

**Incomplete.** Prediction selection and several explanatory UI improvements were implemented and tested. An English/Arabic language foundation now covers sign-in, navigation, selected page headers, status badges and parts of Prediction. It does **not** yet translate the complete application, all dialogs, errors, tooltips or dynamic messages. The Arabic interface displays a notice about incomplete coverage. Authenticated browser acceptance, responsive/theme review of application pages, and Pop!_OS acceptance remain outstanding. Do not publish this as a fully bilingual release.

## Prediction selection

The precise cause of the owner's reported disabled button could not be established from the supplied observation: the available browser did not have an authenticated session, and the old UI did not display its blocking condition. Source inspection showed the button also required a selected validated model, an online engine, a project, and no in-flight prediction; the model initially had no selection. Separately, a concrete upload problem was found: selecting a file already present in the project produced only a duplicate count, so a new-file-only submission could have no image IDs. Archived library images were also offered although the jobs API rejects them.

The form now shows the blocking condition next to the button, provides engine reconnection, counts pending new files without requiring a second selection, and hides optional existing-library selection under a separate disclosure. Project-scoped exact duplicates deliberately selected as new files can be reused without copying their bytes. Archived and temporary Quick Test images are not reused. The catalog and initial Prediction list exclude archived images. Duplicate-submission locks, project/model checks and backend validation remain. Confidence and IoU defaults are unchanged; CUDA is selected only when reported available.

Tests cover missing model/project/images, one and ten new selections, simulated removal and clearing, new plus existing selection, invalid/empty/oversized files, offline/retry, duplicate submission and project-scoped duplicate reuse. The selection UI test mocks the file-drop component and does not establish actual browser file-picker or drag-and-drop behavior. A real authenticated upload through the changed Next.js route remains unverified.

## Training and knowledge

The Base Models cards now emphasize model purpose, local status and installation while placing benchmark, artifact and license details in an expandable section. The text explains pretrained starting weights, that installation does not train the user's dataset, COCO results are reference values, and file size differs from training GPU memory. Badges no longer wrap awkwardly. Installation and removal operations were retained; no model was trained or downloaded in this pass.

The Knowledge Base page now explains project-scoped records, general class associations, the built-in Unique identifier, optional custom fields, OCR review, unmatched/ambiguous cases and historical snapshots. It does not claim that YOLO identifies an owner. Image Sources explains optional labels and explicitly says there is no live stream; Image Library and System Status explain their purposes. Owner-controlled fictional vehicle-record instructions are in `docs/reports/final-owner-handoff.md`; no fictional records were created in the owner's database.

## Language and RTL

`src/lib/i18n.ts` centralizes a typed English/Arabic message catalog and fallback. The choice is stored in the `localvision-language` cookie, read by the root layout on each request, and independent of theme. Arabic sets `lang=ar` and `dir=rtl`; English uses LTR. The switcher appears at sign-in and in the authenticated shell. Only explicitly keyed interface text is translated: user project names, filenames, class names and identifiers are not automatically translated. Shared status badges and the main Prediction selection controls have partial translations. English and Arabic key parity, fallback, language cookie, and direction are tested. Date/count helpers are tested, but date/count localization is not yet applied consistently throughout the product.

Arabic remains incomplete: most forms and page bodies, Evaluation, Knowledge Base controls, viewer controls, dialogs, validation, server errors, tooltips, dynamic counts and accessibility labels still need translation and RTL review. The language feature is not a complete Arabic version. The root cookie read makes routes dynamically rendered; this is an intentional trade-off to render the saved direction on the first response.

## Route-by-route review checklist

Status is source/automated review unless explicitly marked browser checked. No authenticated route below was visually accepted in this pass.

| Route or feature | Status |
| --- | --- |
| Sign-in | English and Arabic switch/reload checked in an unauthenticated browser; successful authentication not checked. |
| Dashboard; Projects and project overview | Shared navigation and selected headings translated; populated, empty and error views not visually reviewed. |
| Datasets, versions/details, Explorer and annotations | Existing functionality and automated viewer tests retained; authenticated import, empty/error states and RTL not visually checked. |
| Classes | Existing tests retained; page and edit dialogs not visually reviewed. |
| Base Model Registry; Training Jobs, detail and Training Studio | Base cards and explanatory copy revised; install/remove and responsive states not browser-tested. |
| Model Registry; Evaluation and comparison | Existing model/evaluation artifacts remain; full chart and comparison rendering not checked in a browser. |
| Prediction (`/analysis-jobs`), Prediction Jobs and Quick Test | Selection and upload regressions tested with fixtures; old route remains; full authenticated multi-image browser flow and upload-to-result flow pending. |
| Image Sources; Image Library | Descriptions clarified; populated, empty and responsive controls not visually checked. |
| Results and detail | Existing viewer and persistence tests retained; visual rendering, OCR correction and saved-result reopening pending in browser. |
| Knowledge Base | Introductory guidance revised; project record operations use the existing schema. Authenticated forms and fictional-record creation not visually checked. |
| Settings and System Status (`/[section]`, `/system-status`) | Selected headings and status badges have translations; page contents and offline/error behavior not visually reviewed. |
| Loading/error boundaries, dialogs, navigation and tooltips | Some existing tests run; application-wide keyboard, light/dark and RTL acceptance pending. |

The in-app browser reached sign-in, switched English to Arabic, and retained Arabic after reload; it was then restored to English. No screenshots were saved. The available tab had no authenticated session, so the requested desktop/laptop/mobile, theme and viewer matrix is unverified. An earlier automatic approval review rejected launching a separate isolated browser-preview server as blocked by policy without a more specific reason. No restriction was bypassed and the owner's password was not requested.

## Real model, OCR and data preservation

An isolated FastAPI worker ran the existing trusted Santu model on the real image named in `final-owner-handoff.md`. It produced two detections, an associated plate, and RapidOCR text `BBX 3499` at 0.9943 on this known tuning image. A separate isolated SQLite test used that output to manually match a fictional project-scoped record and reopen a historical snapshot in a new process. Route authorization was mocked. This is not an authenticated browser upload, and it is not evidence that automatic OCR matching is reliable. The original image, model and owner records were not modified; the new prediction is `storage/plate-ocr-evaluation/bilingual-real-predictions.json`.

No schema migration or backup was needed. Prisma reported seven migrations and an up-to-date database. No model was retrained. The existing OCR limitations and incomplete automatic matching are detailed in `plate-ocr-and-automatic-match-report.md`.

## Verification and publication

- Full Vitest: **32 files, 81 tests passed** with both existing real-output fixture paths supplied. Full Python suite: **27 passed**, one existing Starlette/httpx deprecation warning. Typecheck, ESLint and production build passed after the changes.
- The running development server had previously logged a Turbopack resource error while scanning a large dataset archive. Tailwind scanning was limited to `src` using explicit source detection; the production build succeeded and a restarted local sign-in response and generated CSS were checked. This reduces the observed scan surface but does not prove all resource errors are eliminated. See [Tailwind source detection documentation](https://tailwindcss.com/docs/detecting-classes-in-source-files).
- No files were staged, committed or pushed. A limited scan of 295 tracked/nonignored candidates found no files over 5 MiB and no common model/database/archive binary extensions; matches on credential-like patterns were prompts, generation examples, test fixtures or translation text. This is not a complete secret audit. `.gitignore` excludes local secrets, databases, backups, storage, datasets, weights, uploads, runs, virtual environments and node modules. The three migration directories `20261221180000_platform_management`, `20261222145557_knowledge_base_linking`, and `20261222150000_knowledge_model_class_map` remain untracked and must be reviewed and included for publication.

## Remaining work

1. Complete and review Arabic translations across every actual route, message, control, dialog, validation and accessibility label; handle pluralization, dates, dynamic statuses and mixed-direction technical data. Remove the partial-translation notice only after full coverage.
2. Perform authenticated browser acceptance for Prediction, viewer wheel/pan/opacity/fullscreen, result save/reopen, Knowledge Base and Evaluation, in both languages and themes at desktop, laptop and mobile sizes. Verify file selection and drag/drop with real browser files and old `/analysis-jobs` navigation.
3. Continue to treat OCR results as suggestions and manually review identifiers. Real automatic plate-to-database accuracy has not been established.
4. Review all untracked source, tests and the three migrations in GitHub Desktop, and verify private-repository settings before any owner-created commit or push.


## Continuation: viewer, knowledge controls and verification

**Status remains incomplete.** This continuation adds Arabic strings for many image-viewer controls, OCR/linking labels, Knowledge Base record/navigation controls, and the curated technical terminology tooltips. It retains the partial-translation notice. The viewer holds the image coordinate surface LTR even in an RTL page, and uses logical side/alignment styles and RTL-aware navigation. A focused rendered-component test checks Arabic zoom, preservation of a class name and the unchanged bounding-box x coordinate. The language preference remains cookie-based and independent of theme. This is source and automated-test coverage, not visual acceptance; mixed text, tooltip positioning, charts, responsive layouts and light/dark themes need a browser review.

**Translation inventory:** Sign-in has language controls and was previously checked unauthenticated; it should not be considered fully accepted for all errors. No protected route can yet be certified fully translated. Navigation, selected Dashboard and Projects headings, Prediction selection, Knowledge Base records, Results/viewer and status badges are partially translated. Dataset import/details, Classes, project editing, Training Jobs/Studio, Model Registry, Evaluation/charts, Image Sources/Library, Settings, System Status, Quick Test, result errors, upload/validation errors, confirmations, dynamic dates/counts, and some Knowledge Base field/import controls still contain English. API error text and user-supplied content may remain English. Arabic terminology covers the currently enumerated tooltip terms, but other tooltips need a separate audit. Do not advertise the application as completely bilingual.

The available in-app browser opened `/analysis-jobs` on the running local service and was redirected to `/sign-in`; it had no authenticated application session. No protected pages, viewport matrix, themes, upload flow, visual viewer, or browser save/reopen were accepted in this continuation. A previous automatic approval review rejected a separate isolated browser-preview server as blocked by policy, without a more specific reason. That decision was not bypassed; no owner's password was requested or read. Owner acceptance remains necessary in both English/LTR and Arabic/RTL, light/dark, desktop/mobile.

The original reported disabled-button cause remains **undetermined** without reproducing the same authenticated state. The form shows the current missing prerequisite, supports new uploads automatically, and separates optional existing-library selection. A UI regression test with a mocked upload selects ten new images and one existing image, keeps Advanced settings collapsed, and verifies eleven IDs and default settings in the job submission. It is not a real browser upload. Separately an isolated real CPU worker using the existing Santu checkpoint processed two real selected images, completing two of two and returning two detections per image; the output is `storage/plate-ocr-evaluation/bilingual-multicheck.json`. This is direct engine verification, not end-to-end Next.js submission.

The existing real RapidOCR output was exercised against an isolated migrated SQLite database containing fictional records: a project-scoped manual lookup was saved, a record was edited, and a fresh process reopened the original historical snapshot. An additional previously recorded real Tesseract prediction passed the corresponding isolated manual-review persistence test. Both tests mock management authorization; neither proves a new authenticated browser flow or reliable automatic matching. Instructions for the owner's explicitly selected fictional record and the real demonstration image are in `docs/reports/final-owner-handoff.md`; no demo record was added to the owner's database.

Verification in this continuation: full Vitest **31 files and 82 tests passed, one test skipped** because its optional real-output path was not configured; that real-output test then passed separately with `LOCALVISION_PHASE3_PREDICTIONS` set. The updated focused language/viewer/prediction tests passed **8 tests**. Full Python suite **26 passed, one skipped**, with an existing Starlette/httpx warning; with `LOCALVISION_TESSERACT` set to the locally installed executable, the identifier suite passed **10 tests**, including the previously skipped OCR invocation. Typecheck, ESLint and production build passed. Services were restarted on `127.0.0.1:3001` and `127.0.0.1:8000` after the build. No new migration, data reset, training, commit or push was performed.

Publication still requires review and inclusion of the untracked `prisma/migrations/20261221180000_platform_management/`, `prisma/migrations/20261222145557_knowledge_base_linking/`, and `prisma/migrations/20261222150000_knowledge_model_class_map/` directories together with relevant untracked source and tests. They are existing migrations, not migrations introduced in this continuation.


## Continuation: route inventory and shared-state translations

**The bilingual task remains incomplete and is not ready to be represented as a fully Arabic release.** This pass translated the shared platform loading and error boundaries, confirmation Cancel/Working labels, Dashboard summary labels and much of the System Status static copy with typed keys. These translations respond to the language context; English remains available and existing data is not translated. The Arabic partial-coverage notice remains. Many actual page bodies and API/validation messages still require work.

The following matrix is an implementation/source inventory, not an authenticated visual acceptance. English is present on each route; “partial” means Arabic strings remain missing. RTL is only supported by the global direction and selected logical styles; it has **not** been accepted on an authenticated page. Existing tests apply where noted, but do not prove page-wide translation.

| Actual route | English | Arabic and explicit remaining examples | RTL | Automated / authenticated browser status |
| --- | --- | --- | --- | --- |
| `/sign-in` | Present | Keyed sign-in UI; backend errors need review | Global direction | Language tests; unauthenticated sign-in previously checked |
| `/dashboard` | Present | Summary cards, status headings and empty state translated; activity action text and dates need review | Partial | Language tests; protected page not browser checked |
| `/projects` | Present | Partial: project forms and management confirmations | Partial | Project tests; browser pending |
| `/projects/[id]` | Present | Partial: Suggested next step, actions and project editor | Partial | Project tests; browser pending |
| `/datasets` | Present | Partial: import, version list, validation messages | Partial | Dataset tests; browser pending |
| `/datasets/[id]` | Present | Partial: details, explorer and annotation controls | Partial | Dataset/viewer tests; browser pending |
| `/classes` | Present | Partial: class editing and knowledge associations | Partial | Class tests; browser pending |
| `/training-jobs` | Present | Partial: base models, configuration and training lifecycle | Partial | Training tests; browser pending |
| `/training-jobs/[id]` | Present | Partial: detail, progress and actions | Partial | Training tests; browser pending |
| `/models` | Present | Partial: registry, validation, imports and package operations | Partial | Model trust tests; browser pending |
| `/evaluation` | Present | Partial: metrics, charts, comparison, empty and error states | Partial | Evaluation tests; browser pending |
| `/analysis-jobs` | Present | Partial: selection controls translated, job messages and lifecycle incomplete | Partial | Mocked selection/submission tests; browser pending |
| `/quick-test` | Present | Partial: Quick Test and OCR configuration messages | Partial | Viewer/identifier tests; browser pending |
| `/image-sources` | Present | Partial: source descriptions, forms and actions | Partial | Management tests; browser pending |
| `/images` | Present | Partial: gallery, sorting, upload and batch controls | Partial | Management/upload tests; browser pending |
| `/results` | Present | Partial: list, filters and empty states | Partial | Result tests; browser pending |
| `/results/[id]` | Present | Partial: viewer and OCR controls partly translated; errors and details remain | Partial; image canvas kept LTR | Viewer and isolated persistence tests; browser pending |
| `/knowledge-base` | Present | Partial: record controls translated; guidance, custom fields, import and errors remain | Partial | Knowledge/persistence tests; browser pending |
| `/system-status` | Present | Much static copy translated; CUDA state, storage area names, diagnostics and unavailable values remain | Partial | No authenticated visual check |
| `/[section]` (including Settings) | Present | Partial: body, settings and offline guidance | Partial | No authenticated visual check |
| Shared shell, dialogs and boundaries | Present | Navigation and tooltip terms partly translated; shared loading/error translated; dialog titles, API errors and accessibility labels remain | Partial | Language and dialog tests; browser pending |

The automatic catalog parity test checks keys that have been defined, **not** completeness of all user-facing interface text. A source scan identifies substantial raw English remaining in the training studio, Evaluation dashboard, Prediction, Model Registry, image library, project management and other components. Dynamic backend errors still need stable codes and localized UI handling; they must not be translated by guessing or by changing owner-generated content. Dates, counts, mixed-direction identifiers, charts, dialogs, mobile layout, and light/dark combinations need further implementation or visual review.

The currently available in-app browser again reached `/sign-in` after requesting `/analysis-jobs` at the listening local service. It had no authenticated session. Therefore no protected route, real file-picker submission, live progress, vehicle-record creation, OCR correction/save/reopen, or desktop/mobile/theme/RTL matrix was browser verified in this continuation. The original disabled-button root cause remains undetermined. Prior isolated tests demonstrate selected-image submission through a mocked UI and real inference separately; they do not establish the owner's actual browser scenario. Prior tests using real OCR output and fictional isolated records demonstrate manual project-scoped linking and historical snapshot reopening with mocked authorization, not reliable automatic matching.

No schema migration, owner data modification, model training or Python AI change was made in this continuation. No Python test rerun was required for unchanged AI behavior. Full Vitest with both recorded real-output inputs configured: **32 files, 84 tests passed**; focused language, dialog and prediction tests: **11 passed**. Typecheck and ESLint passed. Production build status is recorded below. The three existing untracked migrations remain mandatory publication review items: `20261221180000_platform_management`, `20261222145557_knowledge_base_linking`, and `20261222150000_knowledge_model_class_map`. No files were staged, committed or pushed.

Production build: passed with Next.js 16.5.1 after these application changes.


## Further continuation: batch implementation status

**Incomplete: do not treat this as full bilingual support.** This pass adds centrally keyed Arabic text for static controls in dataset lists/details/explorer/import/management, class browsing/color editing, advanced training and training details, model registry, evaluation, prediction, image library, Quick Test and result lists. Existing user content and data were not translated or modified. The earlier route matrix remains applicable: all protected routes remain partial and unaccepted in an authenticated browser. A key-parity and representative-message test checks only defined messages, not all route text.

Known English in Arabic mode includes, among other things:

- `src/components/dataset-list.tsx`: search/filter/sort accessibility labels; `dataset-importer.tsx`: placeholder and dynamic validation/server errors; `dataset-explorer.tsx`: class-filter accessibility label.
- `src/components/advanced-training-studio.tsx`: dynamic status, settings, errors and help text; `src/components/training-job-detail.tsx`: dynamic lifecycle and errors.
- `src/components/model-registry.tsx`: search/filter/package labels and validation errors; `src/components/evaluation-dashboard.tsx`: chart accessibility labels, training-history explanation, dynamic metric/selection text.
- `src/components/ai-studio.tsx`: upload/submission/server errors and job lifecycle; `src/components/image-library-gallery.tsx` and `results-list.tsx`: filters, dates, confirmations and dynamic counts; `src/components/quick-test-model.tsx`: dynamic status/errors.
- `src/components/result-viewer.tsx` and `vision-studio.tsx`: remaining interactive status and error branches; `src/components/knowledge-manager.tsx`: class-link and CSV guidance, dynamic validation and backend error responses.
- `src/app/(platform)/[section]/page.tsx`, `system-status/page.tsx`, project pages and remaining shared dialogs: settings/offline text, system details and confirmation content.

Arabic RTL remains globally configured, with the image canvas kept LTR and a coordinate regression test. Charts, dates/counts, mixed-direction text, mobile layouts and themes are not comprehensively verified. Server errors are not yet systematically converted to stable localized codes. A complete route-by-route review, representative rendered-route tests and those translations remain required.

The running web and AI services were available. A fresh in-app browser request for `/analysis-jobs` redirected to `/sign-in`; no authenticated protected route, image upload, prediction progress, OCR correction or save/reopen was inspected in this pass. The exact owner-reported disabled-button cause remains unknown. The previous isolated inference and fictional manual-link evidence remains as described above and is not proof of automatic matching. A prior automatic approval review rejected a separate isolated browser-preview server as blocked by policy without further explanation; it was not bypassed.

Validation: before the final semantic key rename and additional representative test, full Vitest with both real-output fixtures passed **32 files / 84 tests**. After those changes, focused language, prediction, viewer and knowledge tests passed **4 files / 12 tests**; typecheck and lint passed. No Python or AI behavior was changed, so Python tests were not rerun. No migration, data reset, training, stage, commit or push was performed. Review the three previously identified untracked Prisma migration directories for publication.
Production build passed after the batch translations.


## Current working checklist

- [ ] Dataset lists/import/explorer and class accessibility labels, validation and API errors.
- [ ] Advanced Training Studio and job details: dynamic states, settings, errors and help.
- [ ] Model Registry and Evaluation: package/search labels, validation, charts, history and metrics.
- [ ] Prediction, Quick Test, image library and Results: upload, progress, filters, confirmations and dynamic messages.
- [ ] Result viewer and Vision Studio: remaining status and error branches.
- [ ] Knowledge Base: class-link/CSV guidance, field validation and backend errors.
- [ ] Settings, System Status, project pages and shared dialog text.
- [ ] Full RTL, mixed-direction data, date/count, mobile and theme review.
- [ ] Translation completeness and rendered-route tests, prediction submission, typecheck, lint, full Vitest and production build.
- [ ] Authenticated browser review if an authorized session is available.

Items remain unchecked until the whole item is implemented and verified.


## Current checklist progress

**Incomplete.** The checklist above remains open: the Arabic implementation has not yet covered all items or all routes. This continuation localized search, filter, sort and placeholder accessibility text in dataset, model, image and result components; localized dataset list counts and dates; and translated the three identified Knowledge Base class-link/CSV guidance paragraphs. It also replaced Prediction's English-sentence-to-key mapping with stable, typed prerequisite keys, retaining compatibility helpers. New tests cover a rendered Arabic dataset list with unchanged project/model data and localized prediction prerequisite keys.

English remains in the paths and categories documented in the preceding inventory, including dynamic API errors and form validation, Training Studio, model/evaluation dialogs and chart labels, Prediction/Quick Test lifecycle messages, Results/OCR branches, Knowledge Base fields and CSV actions, Settings and system diagnostics. No route-wide item has been marked complete. Key parity and representative tests are not a completeness audit. The pre-existing language cookie/direction and LTR viewer canvas tests do not prove responsive or visual RTL correctness.

At this check the local services were not listening on ports 3001/8000; the available in-app browser had no tab or authenticated session. Earlier protected-page checks redirected to sign-in. The isolated preview server remains unavailable following the earlier automatic approval review rejection, which gave no more specific reason; no authentication or restriction was bypassed. The owner's disabled-button scenario was not reproduced. The existing test selects ten new fixture files and one optional library image with Advanced collapsed and verifies eleven IDs in a mocked job submission; it is not an authenticated upload or real engine prediction. Previous isolated OCR and fictional manual-match tests remain the evidence described above, not proof of automatic matching.

No migration or Python changes were made and no owner records, artifacts or authentication were intentionally altered. Python tests were not rerun. The three existing untracked Prisma migration directories remain publication review items.
Final verification after the source changes: typecheck, ESLint and production build passed; full Vitest passed 32 files and 87 tests with both recorded real-output fixture paths configured.


## Dataset import and OCR settings continuation

**Overall implementation remains incomplete.** The existing route matrix and unchecked working checklist remain current. Dataset import now returns stable codes for authorization, origin, project, name, archive and import failures while retaining the previous English `error` and field data for API compatibility. The import form localizes known codes, upload/validation stages and static guidance; unknown technical failures are exposed under expandable technical details. Archive validation issues remain server-generated English and require structured issue codes for accurate translation. Identifier class settings now have localized labels and status messages; class names remain unchanged and use automatic direction. Tests exercise known and unknown import codes, rendered Arabic field errors, preserved project names and OCR class identifiers.

Outstanding exact source areas include:

- `src/server/datasets/yolo.ts`, `src/server/datasets/service.ts`, `src/components/dataset-details.tsx`, `src/components/dataset-explorer.tsx`: structured validation issue codes, messages and remaining viewer/status copy.
- `src/components/advanced-training-studio.tsx`, `training-job-detail.tsx`, `model-registry.tsx`, `evaluation-dashboard.tsx`: dynamic statuses, preflight/API errors, charts and accessibility labels.
- `src/components/ai-studio.tsx`, `quick-test-model.tsx`, `image-library-gallery.tsx`, `results-list.tsx`: upload and job lifecycle messages, errors, confirmations and counts.
- `src/components/result-viewer.tsx`, `vision-studio.tsx`, `knowledge-manager.tsx`, `src/server/knowledge/`: OCR/result states, knowledge validation, lookup and CSV error codes.
- `src/app/(platform)/[section]/page.tsx`, `system-status/page.tsx`, project components and shared dialogs: settings, diagnostics, confirmations, mixed text and responsive RTL review.

No route is certified fully translated or visually accepted by this pass. The browser inventory showed no authenticated in-app tab and ports 3001/8000 were not listening; previous protected-page access redirected to sign-in. The original disabled-button scenario was not reproduced: the existing UI test mocks ten uploads and one optional library image, and previous real inference was a separate engine test. Previous fictional OCR matching was manual and isolated. No automatic OCR reliability is claimed. A prior automatic approval review rejected a separate isolated browser-preview server as blocked by policy without a more specific explanation; it was not bypassed.

No database migration, Python AI change, training, staging, commit or push was performed. The previous note regarding the three untracked Prisma migration directories remains applicable.
Final verification after these changes: full Vitest passed 33 files and 90 tests with the recorded real-output fixture paths configured; ESLint, production build, and standalone typecheck passed. A concurrent typecheck initially raced Next.js generated type files and passed when rerun after the build. Python tests were not rerun because Python code did not change.


## Resume checklist: dataset validation codes

- [x] `src/server/datasets/yolo.ts` existing issue codes: centralized Arabic UI messages cover every code emitted by this validator, checked against the source in `tests/dataset-import-localization.test.tsx`. Unknown and older codes retain their original messages.
- [x] `src/server/datasets/service.ts` and `src/app/api/projects/[id]/datasets/import/route.ts`: structural archive failures now carry their existing issue code and original diagnostic without changing stored validation reports.
- [x] `src/components/dataset-importer.tsx`, `src/components/dataset-details.tsx`: display known validation codes in the selected language; retain path information and original technical details.
- [ ] `src/components/dataset-details.tsx`: translate summary headings, dynamic error/warning counts, unavailable labels and date/version text; review mixed-direction class names.
- [ ] `src/components/dataset-explorer.tsx`: translate split controls, counts, loading/error branches and other remaining labels; do not translate image filenames.
- [ ] Continue the remaining Training Studio, training detail, model registry, Evaluation, Prediction, image library, Results, OCR, Knowledge Base, Settings, project, RTL and browser items listed above.

Focused dataset import, YOLO validation and interaction tests passed (3 files, 12 tests); typecheck passed. This does not mark any complete route or authenticated visual acceptance.


## Resume checklist: dataset summary and explorer

- [x] `src/components/dataset-details.tsx`: translated summary headings, unavailable/report labels and dynamic error/warning counts; class names use direction isolation. A rendered Arabic test verifies a known saved issue, original filename/path and user-defined class/project names.
- [x] `src/components/dataset-explorer.tsx`: translated split names, class label, progress/count summary and failure summary; original diagnostic remains visible in technical details. It leaves image filenames and canvas geometry unchanged.
- [ ] Remaining dataset details: historical or unrecognized validator messages remain in their original language, as do raw split identifiers in technical statistics. ZIP validation diagnostics that originate outside the known issue codes remain technical details. Actual authenticated browser, responsive and theme review remains pending.
- [ ] Next: `src/components/advanced-training-studio.tsx` and `src/components/training-job-detail.tsx`: dynamic training states, setup/API errors, chart titles and tooltips. Then continue the remaining files listed in the prior checklist.

Focused dataset/import/validator tests passed (3 files, 13 tests). These checks do not establish full route translation or browser acceptance.


## Resume checklist: Training Studio field guidance

- [x] `src/lib/training-field-copy.ts` and `src/components/advanced-training-studio.tsx`: all 16 built-in numeric training-field labels and explanations, plus initialization, optimizer, cache, AMP and deterministic setting explanations, use Arabic copy in Arabic mode. Unknown/custom values and preset names remain unchanged. Tooltip accessible labels follow the chosen language.
- [ ] `src/components/advanced-training-studio.tsx`: built-in preset presentation, model download/preflight/start states, dynamic API errors, dataset summaries and remaining labels/confirmations.
- [ ] `src/components/training-job-detail.tsx`: chart titles, progress, cancellation, monitoring errors and labels.
- [ ] Continue Model Registry, Evaluation, Prediction, Quick Test, image library, Results, OCR, Knowledge Base, Settings, project and RTL work listed above.

The field test checks every numeric field defined in the component and verifies unchanged custom values; focused training tests passed (2 files, 4 tests), and typecheck passed. No authenticated browser acceptance was performed.


## Resume checklist: training presets and job summary

- [x] `src/components/advanced-training-studio.tsx`: built-in preset names display localized labels while the preset keys and user-created preset names remain unchanged.
- [x] `src/components/training-job-detail.tsx`: translated summary card labels, dates/unavailable values, cancel button, chart titles and empty worker log. Worker logs and recorded technical data remain untouched.
- [ ] `src/components/advanced-training-studio.tsx`: preflight/download/start status, server errors, dataset counts and remaining controls.
- [ ] `src/components/training-job-detail.tsx`: monitoring/cancellation API errors, duration formatting and chart legend/accessibility review.
- [ ] Next: Model Registry and Evaluation, followed by Prediction, Quick Test, image library, Results, OCR, Knowledge Base, Settings/project components, complete RTL and authenticated visual review.

Focused training and language tests passed (3 files, 11 tests). These are implementation checks; they do not certify the complete training routes.


## Verification and next unfinished work

After these changes, full Vitest passed **34 files / 93 tests** with the two recorded real-output fixture paths configured; ESLint, production build and standalone typecheck passed. Python was not changed or retested. No schema migration, training, staging, commit or push was performed.

The route matrix above still marks all protected routes partial: do not describe the full bilingual implementation as complete. Resume first at `src/components/advanced-training-studio.tsx` for download/preflight/start states and API error codes, then `src/components/training-job-detail.tsx` for monitoring/cancellation errors, duration and chart accessibility. Continue Model Registry, Evaluation, Prediction, Quick Test, image library, Results, OCR, Knowledge Base, Settings and project components as enumerated above. Dataset explorer unknown errors and historic unrecognized validator messages intentionally retain their original technical text pending stable error codes. RTL, themes and mobile require further code and visual review.

The in-app browser had no open authenticated tab, and local ports 3001/8000 were not listening when checked. The previous isolated browser-preview server was rejected by automatic approval review as blocked by policy without a more specific reason; no workaround was attempted. The owner's disabled-button state and actual authenticated upload remain unverified. The existing test's ten selected new files and one optional library image use mocked upload; a prior separate real engine run is not an authenticated browser submission.


## Resume checklist: Training Studio lifecycle continuation

- [x] `src/components/advanced-training-studio.tsx`: localized built-in source-selection/copy, preset-save, download-action, preflight-button/readiness and model-install labels, plus static pretrained/benchmark/preset/scratch/custom guidance. IDs and user-created preset names remain unchanged.
- [ ] Same file: dynamic engine preflight error/warning strings, download/server errors, model usage and source, normalized YAML/count summary, initialization details and several remaining labels require stable codes or further localized presentation.
- [ ] `src/components/training-job-detail.tsx`: monitoring/cancellation server errors, duration formatting and chart legend/accessibility review.
- [ ] Continue `src/components/model-registry.tsx`, `evaluation-dashboard.tsx`, `ai-studio.tsx`, `quick-test-model.tsx`, `results-list.tsx`, `knowledge-manager.tsx`, Settings and shared components as listed above.

Focused training tests passed (2 files, 4 tests). This scope does not certify the Training Studio route as complete.


## Resume checklist: Evaluation headings and RTL controls

- [x] `src/components/evaluation-dashboard.tsx`: localized evaluation tab labels, search labels, chart titles and subtitles, comparison navigation, and chart-close accessibility text. Replaced selected fixed left/right alignment with logical start/end classes. A rendered Arabic test verifies localized tabs and unchanged owner model/project names.
- [ ] Same file: localized plot titles originating in stored artifact metadata, table headings, dynamic missing values, settings labels, split summaries and chart accessibility/visual RTL need further work.
- [ ] Next: Model Registry errors and dialogs; then Prediction, Results, Knowledge Base, Settings and the remaining Training Studio/API diagnostics in the prior checklist.

Focused Evaluation rendering test passed (1 test); no authenticated visual acceptance.


## Resume checklist: Model Registry presentation

- [x] `src/components/model-registry.tsx`: localized package/trust guidance, import action, registry pagination, model summary labels/dates, and archive/delete/checkpoint-validation dialog copy. User model/project names and checkpoint values are unchanged. `ConfirmAction` accepts an explicit destructive flag so Arabic delete retains destructive styling; focused dialog tests passed.
- [ ] Same file: dynamic server import/validation/save/delete errors and metric unavailable labels still need stable codes/localization; technical metadata remains original.
- [ ] Continue `evaluation-dashboard.tsx` remaining chart/metric text, `ai-studio.tsx`, `quick-test-model.tsx`, `results-list.tsx`, `knowledge-manager.tsx`, Settings and shared UI in the prior checklist.

Focused dialog/Evaluation tests passed (2 files, 6 tests); this does not establish full route or browser acceptance.


## Resume checklist: Prediction upload stages

- [x] `src/components/ai-studio.tsx`: upload, server-side processing and completed upload counts are stored as stable UI states and translated at render time. Device availability guidance is localized. Existing selected-file and job API values remain unchanged.
- [ ] Same file: submission and server error details, job history, empty state, confirmation copy and other training labels still require localization. `src/components/quick-test-model.tsx` and Results/OCR remain partially translated.
- [ ] Continue Knowledge Base and Settings/project components, remaining training/model/Evaluation issues and RTL/visual review as listed above.

Focused Prediction selection and workflow tests passed (2 files, 9 tests). They use mocked uploads and do not reproduce the owner’s authenticated issue.


## Resume checklist: Knowledge Base and Settings

- [x] `src/components/knowledge-manager.tsx`: localized selected-record dates, field checkbox labels, CSV import guidance and preview counts while keeping CSV column names, values and record identifiers unchanged. Existing CSV preview invalidation tests passed.
- [x] `src/app/(platform)/[section]/page.tsx`: localized the Settings local-environment guidance and System Status link text. This is a code-level check; authenticated visual acceptance is still pending.
- [ ] `src/components/knowledge-manager.tsx`: dynamic API/field/CSV validation errors, field-type names, class associations and remaining counts/actions need translation using stable codes.
- [ ] `src/components/ai-studio.tsx`, `quick-test-model.tsx`, `results-list.tsx`, `result-viewer.tsx`: remaining submission, lifecycle, OCR, error and confirmation messages.
- [ ] `src/components/advanced-training-studio.tsx`, `training-job-detail.tsx`, `model-registry.tsx`, `evaluation-dashboard.tsx`: dynamic backend errors, missing-value/metric copy, tooltips, charts and RTL review as above.
- [ ] Shared components, project pages, system diagnostics and full responsive/theme visual acceptance remain open.

Focused Knowledge Base, dialog, Prediction and Evaluation tests passed (4 files, 12 tests); no authenticated browser review was performed.


## Verification and next unfinished items

Full Vitest passed **35 files / 95 tests** with the two recorded real-output inputs configured; the only subsequent source change removed an unused destructured variable. ESLint, the production build and standalone typecheck passed after that cleanup. Python was not changed or retested. No migration, training, staging, commit or push was performed.

The bilingual implementation remains incomplete. Resume at `src/components/ai-studio.tsx` (submission, job lifecycle, API errors and confirmations), `quick-test-model.tsx`, `results-list.tsx` and `result-viewer.tsx`; then `knowledge-manager.tsx` dynamic field/CSV errors, `model-registry.tsx` API errors, `evaluation-dashboard.tsx` plot/metric/missing-value copy, `advanced-training-studio.tsx` and `training-job-detail.tsx` API/preflight/monitoring errors, and `system-status/page.tsx` plus project/shared controls. Existing route matrix remains partial; unknown server and historical diagnostics are retained rather than guessed. RTL, light/dark and mobile acceptance remain incomplete.

Current local ports 3001/8000 were not listening and the in-app browser inventory showed no authenticated tab. The previously recorded isolated browser-preview server was rejected by automatic approval review as blocked by policy, without a more specific reason; it was not bypassed. The original disabled-button issue and authenticated upload have not been reproduced. The ten-new-image-plus-library test mocks upload, and prior real inference was a separate engine run.


## Resume checklist: Prediction submission messages

- [x] `src/components/ai-studio.tsx`: localized copy-settings, upload/submission failure summaries, successful submission, no-added-image guidance, cancellation request/confirmation and empty job-history messages. Original server diagnostics remain available in technical details; user job names are preserved. The focused Prediction UI test covers Arabic upload failure and diagnostic preservation.
- [ ] Same file: server-provided field errors, training hints, job dates/progress and remaining status copy require localization.
- [ ] Next file: `src/components/quick-test-model.tsx` — localize upload, inference, save, cancellation and error states while retaining temporary/saved semantics and original server diagnostics.
- [ ] Then `results-list.tsx`, `result-viewer.tsx`, `knowledge-manager.tsx`, `model-registry.tsx`, `evaluation-dashboard.tsx`, training components, system/project/shared UI and full RTL review as detailed above.

Focused Prediction tests passed (5 tests); no authenticated browser or real upload was performed.


## Resume checklist: Quick Test states

- [x] `src/components/quick-test-model.tsx`: translated image/device labels, upload/validation/queued/saved/cancellation states, result saved/temporary state and generic failure summary. Original unknown diagnostics remain under technical details; exact model and class names stay unchanged. A rendered Arabic test verifies the upload error and diagnostic.
- [ ] Same file: engine-provided result errors and CUDA option availability details still require stable codes/localized labels and authenticated visual verification.
- [ ] Next file: `src/components/results-list.tsx` — localize pagination, dates/counts, prompts and archive/delete confirmations, preserve result names and original error diagnostics.
- [ ] Then `result-viewer.tsx`, `knowledge-manager.tsx`, `model-registry.tsx`, `evaluation-dashboard.tsx`, training components, system/project/shared UI and RTL review as detailed above.

Focused Quick Test test passed (1 test); this uses mocked upload and does not establish real inference or authenticated browser acceptance.


## Resume checklist: Results list presentation

- [x] `src/components/results-list.tsx`: translated filter date labels, archive visibility, result counts, name prompt and archive/delete descriptions; dates use the chosen locale and result names retain original text with direction isolation. Delete keeps explicit destructive styling.
- [ ] Same file: server update/delete errors, duration units and additional status details still require localized codes/formatting and browser verification.
- [ ] Next file: `src/components/result-viewer.tsx` — localize remaining OCR/link correction, retry, failure and saved-result states using stable status codes without changing detections or historical values.
- [ ] Then `knowledge-manager.tsx`, `model-registry.tsx`, `evaluation-dashboard.tsx`, training components, system/project/shared UI and RTL review as detailed above.

Focused Quick Test, dialog and language tests passed (3 files, 13 tests); no authenticated browser acceptance was performed.


## Resume checklist: OCR and linking errors

- [x] `src/components/result-viewer.tsx`: localized OCR retry, association, record search and link failure summaries; original unknown diagnostic text remains available under technical details. Association network failures are now caught. OCR text remains isolated and unchanged, and historical link dates follow the selected locale.
- [ ] Same file: remaining raw engine-provided result data, nonlocalized technical values and complete visual/RTL acceptance still require review; do not treat OCR matches as verified.
- [ ] Next file: `src/components/knowledge-manager.tsx` — localize field types, field/CSV validation errors and remaining association controls using stable codes, preserving values and project scoping.
- [ ] Then `model-registry.tsx`, `evaluation-dashboard.tsx`, remaining `ai-studio.tsx` and `quick-test-model.tsx` lifecycle/API errors, training components, system/project/shared controls and RTL visual review.

Focused viewer, identifier and Quick Test tests passed (3 files, 8 tests); typecheck passed. These include fixtures and are not authenticated browser verification.


## Resume checklist: Knowledge Base field types

- [x] `src/components/knowledge-manager.tsx`, `src/lib/i18n-knowledge.ts`: localized presentation of known built-in field type codes using a code mapping; stored type codes, custom field labels, record names and values remain unchanged. Tests cover known and unknown codes.
- [ ] Same component and `src/app/api/projects/[id]/knowledge/route.ts`: dynamic field/CSV validation errors still return English strings and need structured codes or other maintainable localized responses; association actions and other dynamic copy need review.
- [ ] Next file: `src/components/model-registry.tsx` — localize server import/save/validation/delete failure summaries while retaining original diagnostics; add structured error codes where safe.
- [ ] Then `evaluation-dashboard.tsx`, remaining `ai-studio.tsx` / `quick-test-model.tsx`, training components, system/project/shared UI and RTL review as listed above.

Focused language, Knowledge Base and identifier tests passed (3 files, 14 tests); no browser acceptance.


## Resume checklist: Model Registry failure presentation

- [x] `src/components/model-registry.tsx`, `src/components/ui/confirm-action.tsx`: localized import/save/confirmation failure summaries while keeping unknown server messages accessible in technical details. Destructive confirmation behavior and existing diagnostics are preserved; focused tests passed.
- [ ] Model Registry server responses still lack detailed error codes, and some unavailable values/technical metadata remain untranslated. The generic summary does not translate arbitrary server text.
- [ ] Next file: `src/components/evaluation-dashboard.tsx` — localize split headings, missing metrics, chart/table labels and stored plot titles by safe artifact type; preserve measured data, class and model names.
- [ ] Then remaining Prediction/Quick Test result errors, training preflight/monitoring errors, Knowledge Base field/CSV server errors, system/project/shared UI and RTL review.

Focused dialog, model-trust and Quick Test tests passed (3 files, 7 tests); no authenticated browser acceptance.


## Resume checklist: Evaluation artifact titles

- [x] `src/server/evaluation/load.ts`, `src/lib/evaluation-data.ts`, `src/components/evaluation-dashboard.tsx`: known training curve, confusion matrix and Precision–Recall artifacts carry stable kind/split metadata for localized titles, expanded views and accessibility labels. Older unknown plots retain original titles; metrics, paths and class names are not changed. Training/validation legend labels are localized.
- [ ] `src/components/evaluation-dashboard.tsx`: metric unavailable values, comparison/detail copy, training-configuration labels and chart RTL/visual acceptance remain incomplete.
- [ ] Next file: `src/components/advanced-training-studio.tsx` — finish preflight/download/start errors and remaining dynamic summaries; then `training-job-detail.tsx`, `ai-studio.tsx`, `quick-test-model.tsx`, Knowledge Base server validation, system/project/shared UI and full RTL review.

Focused Evaluation language test passed; typecheck passed. No browser acceptance or change to stored evaluation artifacts occurred.


## Current verification and exact resume point

Full Vitest passed **36 files / 97 tests** with the recorded real-output fixtures configured; ESLint, production build and standalone typecheck passed after the changes. No Python code, migration, data reset, training, stage, commit or push was involved.

**The implementation remains incomplete.** Start next at `src/components/advanced-training-studio.tsx`: localize preflight/download/start failure states and dynamic dataset summaries using stable engine/API codes where available, preserving original diagnostics. Then address `training-job-detail.tsx` monitoring/cancellation errors; `ai-studio.tsx` field errors and job lifecycle; `quick-test-model.tsx` result errors and CUDA option availability; `results-list.tsx` server errors/durations; `knowledge-manager.tsx` and `src/app/api/projects/[id]/knowledge/route.ts` field/CSV validation codes; `model-registry.tsx` detailed error codes; `evaluation-dashboard.tsx` missing metric and comparison/configuration labels; `system-status/page.tsx`, project/shared controls and complete RTL/theme/mobile review. Earlier route matrix still applies; unknown server errors and legacy plot titles remain original technical text.

The in-app browser had no authenticated tab and ports 3001/8000 were not listening. Authenticated prediction upload, protected-route visual acceptance and the owner's exact disabled-button scenario remain unverified. The ten-new-image test mocks upload; prior real engine inference was separate. A prior automatic review rejected the separate isolated browser-preview server as blocked by policy without a more specific reason; it was not bypassed.


## Resume checklist: Training preflight and download diagnostics

- [x] `src/components/advanced-training-studio.tsx`: preflight/download/start failure summaries and dataset split/count/YAML summary are localized; unstructured engine diagnostics are preserved in technical details. Preflight errors and warnings remain expanded and visible. Model names and data values are unchanged. A rendered Arabic preflight test checks summaries and original warnings/errors.
- [ ] Same file: individual engine preflight warnings/errors, model usage/source strings and remaining configuration/status details still require structured backend codes and localization.
- [ ] Next file: `src/components/training-job-detail.tsx`: localize monitoring/cancellation errors, duration units and chart accessibility while retaining engine diagnostics.
- [ ] Then `ai-studio.tsx`, `quick-test-model.tsx`, `results-list.tsx`, Knowledge Base field/CSV validation, model/Evaluation missing values, system/project/shared UI and complete RTL review as listed above.

Focused training/preflight tests passed (2 files, 4 tests); typecheck passed. No browser acceptance or training was performed.


## Resume checklist: training-job monitoring

- [x] `src/components/training-job-detail.tsx`, `src/lib/model-presentation.ts`: localized monitoring/cancellation failure summaries, duration units and chart legend/accessibility labels; original unknown diagnostics remain under technical details and English formatting remains the default.
- [ ] `src/components/training-job-detail.tsx`: engine-provided job errors and full chart/mobile/RTL visual behavior still require review; exact engine messages are preserved.
- [ ] Next file: `src/components/ai-studio.tsx` — localize remaining job lifecycle, date/progress and field-error presentation using stable codes where possible, preserving API values.
- [ ] Then `quick-test-model.tsx`, `results-list.tsx`, Knowledge Base field/CSV validation, model/Evaluation missing values, system/project/shared UI, remaining Training Studio engine diagnostics and complete RTL review as previously listed.

Focused language/training/preflight tests passed (3 files, 11 tests). No training or authenticated browser verification was performed.


## Resume checklist: Prediction job history

- [x] `src/components/ai-studio.tsx`: localized job created/training dates, epoch/elapsed/remaining labels and a generic validation summary. Original field-level server diagnostics remain visible in expanded technical details; IDs and API values are unchanged.
- [ ] Same file: individual field messages still lack server-provided codes, and architecture fallback/training help and some engine strings remain English.
- [ ] Next file: `src/components/quick-test-model.tsx` — localize CUDA availability and engine-provided result error summaries; retain actual diagnostics and temporary/saved semantics.
- [ ] Then `results-list.tsx`, Knowledge Base field/CSV validation, model/Evaluation missing values, system/project/shared UI, remaining Training Studio diagnostics and RTL visual review as above.

Focused Prediction/preflight tests passed (3 files, 11 tests); mocked upload is not a real authenticated prediction.


## Resume checklist: Quick Test and Results diagnostics

- [x] `src/components/quick-test-model.tsx`: CUDA availability and engine-result error summary localized; original diagnostic remains visible in expanded technical details.
- [x] `src/components/results-list.tsx`: localized duration formatting and update-failure summary while preserving the original diagnostic in technical details.
- [ ] Both files still need specific structured server error codes and authenticated visual acceptance; no engine messages were fabricated or altered.
- [ ] Next: `src/app/api/projects/[id]/knowledge/route.ts` and `src/components/knowledge-manager.tsx` — add stable field/CSV validation codes and localize responses without modifying record data or project isolation.
- [ ] Then model/Evaluation missing values, system/project/shared UI, individual engine diagnostics and full RTL review as above.

Focused Quick Test, dialog and language tests passed (3 files, 13 tests); typecheck passed. No real browser upload or inference was performed.


## Resume checklist: Knowledge Base validation codes

- [x] `src/lib/knowledge.ts`, `src/app/api/projects/[id]/knowledge/route.ts`, `src/components/knowledge-manager.tsx`: built-in record-field validation and CSV-preview rows carry stable error codes alongside the existing English messages. Arabic displays code-based field guidance for required/type/range/length/option/date/email/URL/duplicate cases; unknown diagnostics remain unchanged. Project scoping, stored data and existing API error fields remain intact.
- [ ] Knowledge Base field-definition/CSV format/action errors outside these codes remain original technical diagnostics; additional safe codes and actual browser verification are still needed.
- [ ] Next file: `src/components/model-registry.tsx` and associated API routes — specific package/validation/save/delete error codes and missing metric values, retaining original details and trust checks.
- [ ] Then `evaluation-dashboard.tsx`, `system-status/page.tsx`, project/shared UI and remaining Training Studio/Prediction engine diagnostics and RTL review.

Focused language, Knowledge Base, CSV preview and identifier tests passed (4 files, 17 tests). No production record was created or modified.


## Resume checklist: Model validation codes

- [x] `src/app/api/models/[id]/validate/route.ts`, `src/lib/model-validation-message.ts`, `src/components/model-registry.tsx`: added stable codes and localized descriptions for administrator access, checksum confirmation and model confirmation errors; existing English API error and validation/trust checks remain unchanged. Missing model metrics and class lists use the selected language.
- [ ] Model package, save/delete and engine checkpoint-validation failures still need specific stable codes; their original diagnostics remain visible.
- [ ] Next file: `src/components/evaluation-dashboard.tsx` — localize unavailable values, comparison/configuration labels and split details without changing stored data or unknown metadata.
- [ ] Then `src/app/(platform)/system-status/page.tsx`, project/shared UI, remaining engine diagnostics and full RTL review. Knowledge Base field-definition/CSV format errors remain pending as recorded above.

Focused model-trust, language and Knowledge Base tests passed (4 files, 13 tests). No checkpoint was loaded or trust changed by these tests.


## Resume checklist: Evaluation missing values and dates

- [x] `src/components/evaluation-dashboard.tsx`, `src/lib/model-presentation.ts`: missing metrics, training/creation dates and durations now follow the selected locale in the updated cards/charts; English remains the default for existing callers. Actual numeric metrics and model values remain unchanged.
- [ ] Same file: comparison explanatory copy, configuration labels, some architecture fallback strings and visual chart RTL remain unfinished. Unknown technical metadata is intentionally preserved.
- [ ] Next file: `src/app/(platform)/system-status/page.tsx` — translate CUDA/device availability and storage summary using stable statuses while retaining original diagnostic paths.
- [ ] Then project/shared UI, remaining Training Studio engine diagnostics, Knowledge Base field-definition/CSV action errors, and complete RTL/visual review as previously listed.

Focused Evaluation/knowledge tests passed (3 files, 6 tests), and typecheck passed. No saved metrics or owner records were modified.


## Resume checklist: System Status summaries

- [x] `src/app/(platform)/system-status/page.tsx`: localized CUDA availability/runtime, missing version/capacity labels and recognized storage-area names through stable internal keys; unknown storage identifiers and diagnostic paths remain unchanged and direction-isolated.
- [ ] Same route: dynamic diagnostic messages still originate as unstructured English text; counts, responsive layout and authenticated visual verification need further review.
- [ ] Next file: `src/components/project-manager.tsx` / `src/components/project-editor.tsx` — translate project forms, statuses, destructive confirmations and errors without changing project names or slugs.
- [ ] Then remaining shared UI, Knowledge Base field-definition/CSV format errors, Training Studio and Model Registry engine diagnostics, Evaluation comparison copy and complete RTL visual review.

Focused Evaluation/language/knowledge tests passed (3 files, 11 tests); actual protected-page browser acceptance remains pending.


## Resume checklist: project editor

- [x] `src/components/project-editor.tsx`: localized settings labels, local name validation, archive/restore/delete confirmations and generic server failure summary. Original server diagnostics remain available; project name and dependency data are preserved and delete stays disabled when dependencies exist. Rendered Arabic test and project deletion tests passed.
- [ ] `src/components/project-manager.tsx`: creation form, validation, search/filter, dates/counts and archive/restore confirmations remain untranslated; server creation errors require stable codes.
- [ ] Next file: `src/components/project-manager.tsx`, then shared components and the outstanding engine/Knowledge Base/Evaluation diagnostics and complete RTL visual review above.

Focused project editor/deletion tests passed (2 files, 5 tests). No production project was edited.


## Resume checklist: project creation and listing

- [x] `src/components/project-manager.tsx`, `src/app/api/projects/route.ts`: localized project form, client validation, search/filter/sort, pagination, counts, dates and archive/restore copy. Duplicate identifiers now have a stable code and localized field message; entered Arabic names and internal slugs remain unchanged. Rendered test verifies duplicate handling preserves the typed name.
- [ ] Server-generated non-duplicate validation messages still lack individual stable codes; project overview and shared controls require further translation and browser acceptance.
- [ ] Next file: `src/components/evaluation-dashboard.tsx` — finish comparison explanatory text, training configuration labels and architecture fallbacks without altering model metadata.
- [ ] Then `src/app/(platform)/system-status/page.tsx` structured diagnostics, Knowledge Base field-definition/CSV format codes, remaining training engine messages, project overview/shared UI and complete RTL review.

Focused project creation language test passed (1 test); no production project was created or changed.


## Resume checklist: Evaluation comparison

- [x] `src/components/evaluation-dashboard.tsx`: localized comparison instructions, dataset-version warning, baseline/split labels and known numeric training-configuration labels. Model names, dataset names, saved values and metric comparisons remain unchanged.
- [ ] Same file: some configuration labels, split empty messages, plotted artifact metadata and responsive chart/RTL acceptance remain incomplete.
- [ ] Next file: `src/app/(platform)/system-status/page.tsx` and `src/server/storage/diagnostics.ts` — add stable diagnostic codes and translated display while retaining original file paths and dry-run-only behavior.
- [ ] Then Knowledge Base field-definition/CSV format errors, remaining Training Studio/Model Registry engine messages, project overview/shared UI and complete RTL visual review.

Focused Evaluation/project/knowledge tests passed (3 files, 5 tests); no production metrics were changed.


## Resume checklist: storage diagnostics

- [x] `src/server/storage/diagnostics.ts`, `src/app/(platform)/system-status/page.tsx`: missing-artifact diagnostics now include stable codes alongside the existing original messages, allowing localized labels without translating identifiers or paths. Dry-run behavior remains unchanged.
- [ ] System Status counts, date/number presentation and protected-page/mobile/RTL acceptance need review; unknown diagnostic sources must keep their original details.
- [ ] Next file: `src/app/api/projects/[id]/knowledge/route.ts` and `src/components/knowledge-manager.tsx` — finish stable codes for field-definition, CSV format and remaining action errors, preserving existing validation and record data.
- [ ] Then remaining Training Studio/Model Registry engine diagnostics, Evaluation missing/configuration values, project overview/shared UI and complete RTL visual review.

Focused platform/language/Evaluation tests passed (3 files, 12 tests), and typecheck passed. No storage data was modified.


## Resume checklist: Knowledge Base action and CSV codes

- [x] `src/app/api/projects/[id]/knowledge/route.ts`, `src/lib/i18n-knowledge.ts`, `src/components/knowledge-manager.tsx`: known CSV format/mapping/row failures, linked/archive record failures and field-conflict action failures now carry stable codes and localized summaries. Original diagnostics remain available; no project scoping or stored values changed.
- [ ] Field-definition errors that carry individual field constraints, other API failure cases and CSV row diagnostics without a stable code still need specific code mappings; unknown messages are preserved.
- [ ] Next file: `src/components/advanced-training-studio.tsx` and its preflight engine contract — convert remaining individual warning/error strings to stable structured codes before translating; preserve engine diagnostics and actual model behavior.
- [ ] Then model package/checkpoint engine errors, project overview/shared UI, Evaluation comparison remnants and full responsive/RTL/browser acceptance as listed above.

Focused Knowledge Base, language and identifier tests passed (4 files, 17 tests); typecheck passed. No owner records or models were changed.


## Resume checklist: engine preflight issue codes

- [x] `ai/src/localvision_ai/api.py`, `src/server/ai/contracts.ts`, `src/lib/training-preflight-copy.ts`, `src/components/advanced-training-studio.tsx`: known preflight errors and warnings now carry stable parallel codes and display Arabic copy. Existing English arrays, readiness behavior and unknown diagnostics remain compatible; no model training was started. Tests check code coverage and contract preservation.
- [ ] Engine exception diagnostics with `UNKNOWN` and legacy engines without codes remain original technical text. Other download/job errors still need specific stable codes. Restart the local AI engine to load this additive contract change.
- [ ] Next file: `src/components/project-manager.tsx` / `src/app/api/projects/route.ts` — localize individual non-duplicate server validation codes without changing slug generation or owner data.
- [ ] Then `src/components/evaluation-dashboard.tsx` remaining split/configuration text, `src/components/advanced-training-studio.tsx` remaining model metadata/status text, shared/project overview and full RTL visual review.

Focused preflight TypeScript tests passed (2 files, 6 tests); Python preflight suite is running. No production dataset or training artifact was modified.


## Resume checklist: project schema errors and preflight verification

- [x] `src/app/api/projects/route.ts`, `src/lib/project-validation.ts`, `src/components/project-manager.tsx`: structured Zod issue codes now support localized name/slug/length field errors while retaining the original API messages and input values. Unknown cases use a generic localized value.
- [x] Engine preflight Python test passed: 6 tests, one existing Starlette/httpx deprecation warning. No training was performed. Restart the AI engine to load the additive issue-code response.
- [ ] Project edit/delete API-specific error codes and unknown validation diagnostics remain available in original technical details.
- [ ] Next file: `src/components/evaluation-dashboard.tsx` — localize remaining split-empty, configuration and model comparison presentation; preserve actual metrics and user names.
- [ ] Then system/project overview, model package errors, Knowledge Base field-definition/CSV field codes, remaining training/model metadata and responsive/RTL visual acceptance.

Focused project/language tests passed (3 files, 9 tests), and typecheck passed. No production project was changed.


## Resume checklist: Evaluation split and configuration labels

- [x] `src/components/evaluation-dashboard.tsx`: localized missing validation/test split text and recognized training configuration labels; numeric settings reuse the existing training-field translations. Unknown keys and stored values remain unchanged.
- [ ] Remaining evaluation empty/technical fallback text, date/count formatting and chart/mobile/RTL visual acceptance still require review.
- [ ] Next file: `src/components/advanced-training-studio.tsx` — localize built-in base model descriptions, installed/not-installed labels and remaining displayed model status using stable identifiers; preserve arbitrary model metadata.
- [ ] Then project overview/shared UI, remaining Knowledge Base field-definition/CSV error codes, model package/engine errors and complete RTL/browser acceptance.

Focused Evaluation and preflight tests passed (2 files, 4 tests), and typecheck passed. No evaluation artifacts were changed.


## Resume checklist: official base model descriptions

- [x] `src/components/advanced-training-studio.tsx`: official YOLO11 base-model usage descriptions are localized by known catalog IDs, together with local-file and pretrained-source labels. Unknown catalog usage and model names remain original.
- [ ] Other Training Studio configuration summaries and unknown download/engine diagnostics remain technical text; visual acceptance remains pending.
- [ ] Next file: `src/app/(platform)/projects/[id]/page.tsx` and shared project overview components — localize journey prompts and counts without changing project/model names or status values.
- [ ] Then Knowledge Base field-definition/CSV field error codes, model package/checkpoint errors, Evaluation remnants and full RTL/browser acceptance.

Focused preflight/training tests passed (2 files, 6 tests), and typecheck passed. No weights were downloaded or trained.


## Resume checklist: project overview journey

- [x] `src/lib/project-journey.ts`, `src/app/(platform)/projects/[id]/page.tsx`: added stable journey action identifiers and localized the next-action guidance, main section titles, empty/help states and navigation labels. Project descriptions, class/model names and hrefs remain unchanged.
- [ ] The same overview still has untranslated dynamic count/date and training/model metadata strings; these need localized presentation and visual acceptance.
- [ ] Next file: `src/app/(platform)/projects/[id]/page.tsx` — finish dynamic dataset, training, result and knowledge summaries, dates and unavailable states without changing values.
- [ ] Then remaining Knowledge Base field-definition/CSV codes, model package/engine errors, Training Studio metadata and full RTL/browser acceptance as listed above.

Focused journey/project/language tests passed (3 files, 12 tests); typecheck passed. No project records were changed.


## Resume checklist: project overview summaries

- [x] `src/app/(platform)/projects/[id]/page.tsx`, `src/components/language-provider.tsx`: project overview now localizes displayed dates, counts, training/evaluation summaries and missing-value labels through language-aware components. Model/dataset names, values and actual saved metrics remain unchanged.
- [ ] Same route: a few generated fallback model labels and technical metadata still use original English; responsive/RTL browser acceptance remains open.
- [ ] Next file: `src/components/knowledge-manager.tsx` and `src/app/api/projects/[id]/knowledge/route.ts` — complete remaining field-definition and CSV row error-code mappings and keep original diagnostics.
- [ ] Then model package/checkpoint error codes, residual Evaluation/Training Studio fallback text, shared/project overview controls and full visual/RTL acceptance.

Focused project journey/language tests passed (3 files, 12 tests), and typecheck passed. No database values or saved artifacts were changed.

## Resume checklist: Knowledge Base field definitions

- [x] `src/app/api/projects/[id]/knowledge/route.ts`, `src/lib/i18n-knowledge.ts`, `src/components/knowledge-manager.tsx`: field-definition validation now returns stable codes for key format, length, options, constraints and defaults; the editor displays localized field errors and constraint messages. Localized the archive confirmation and required/unique labels. Existing diagnostic messages and stored values remain unchanged.
- [ ] Other API cases and CSV row errors without stable codes still need review; unknown diagnostics remain in their original language.
- [ ] Next: model package and checkpoint errors in `src/components/model-registry.tsx` and corresponding API/engine responses; use stable codes where possible without translating user metadata.
- [ ] Then Training Studio and Evaluation residual messages, project overview/shared UI, remaining routes and RTL/browser acceptance.

Focused Knowledge Base/language tests passed (2 files, 10 tests). No production records were changed.

## Resume checklist: model package and registry failures

- [x] `src/app/api/models/packages/route.ts`, `src/app/api/models/[id]/route.ts`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`, `src/components/model-registry.tsx`: model package input/integrity, duplicate, invalid edit, missing model and referenced model failures now include stable codes and localized descriptions, retaining the original diagnostics. Existing trust validation and checkpoint behavior are unchanged.
- [ ] Package/checkpoint validation internals still return unstructured technical diagnostics; provide individual stable codes if more specific localized guidance is required. Owner-visible generic summaries are localized.
- [ ] Next: `src/components/advanced-training-studio.tsx` — remaining configuration summaries and unstructured download/job errors; then `src/components/evaluation-dashboard.tsx` fallback labels, project overview/shared UI and remaining routes.
- [ ] RTL visual and authenticated browser acceptance remain pending; no browser issue prevents coding.

Focused model/language tests passed (2 files, 11 tests). No packages or checkpoints were changed.

## Resume checklist: training settings summary

- [x] `src/components/advanced-training-studio.tsx`, `src/lib/i18n.ts`: localized base-model technical labels, missing architecture, resume epoch count, effective setting labels and boolean values. Actual configuration values and model names remain unchanged.
- [ ] Unstructured engine/download error details and third-party metadata remain original technical text; specific stable error codes still need implementation where feasible.
- [ ] Next: `src/components/evaluation-dashboard.tsx` — inspect and localize remaining evaluation empty states and technical fallback labels. Then project overview/shared controls and remaining routes/RTL checks.

Focused preflight/language tests passed (2 files, 10 tests). No training was started.

## Resume checklist: Evaluation chart controls

- [x] `src/components/evaluation-dashboard.tsx`: translated validation/test KPI headings, chart expand/close controls and the missing epoch fallback. Existing technical metadata and stored results were not altered.
- [ ] Unknown saved plot titles and provenance keys remain original metadata; chart/mobile/RTL visual acceptance remains pending.
- [ ] Next: `src/app/(platform)/projects/[id]/page.tsx` and shared project overview controls — localize generated fallback labels without altering user model names. Then inspect remaining route-specific messages and RTL behavior.

Focused language tests passed (1 file, 7 tests); the specified Evaluation test path was absent and was not run.

## Resume checklist: project model fallback

- [x] `src/app/(platform)/projects/[id]/page.tsx`, `src/components/language-provider.tsx`, `src/lib/model-presentation.ts`: project overview localizes the missing-model, missing-architecture and generated legacy-model fallback labels. Explicit model names and stored data are preserved.
- [ ] The shared fallback helper has an optional Arabic locale; other callers that precompute names on the server still need to adopt a locale-aware display. Project chart/RTL visual acceptance remains pending.
- [ ] Next: `src/components/prediction-workspace.tsx` (or the actual Prediction form found under `src/components`) — inspect remaining generated progress, upload and validation messages and localize stable cases without translating filenames. Then Results/viewer, Knowledge Base, Settings and shared components.

Focused model/project tests passed (2 files, 8 tests). No database or artifact changes.

## Resume checklist: Prediction job status

- [x] `src/components/ai-studio.tsx`, `src/lib/i18n.ts`: localized the legacy training action, missing architecture/epoch labels and job-error summary. Unknown job diagnostics remain available under technical details; no submitted images or job state were changed.
- [ ] API field error details and engine diagnostics still need stable codes for specific translated guidance. Actual authenticated upload and engine execution remain unverified.
- [ ] Next: `src/components/result-viewer.tsx` and `src/components/vision-studio.tsx` — inspect remaining OCR, identifier and viewer status/accessibility strings; preserve coordinates, names and historical result data. Then Knowledge Base, Settings and shared controls.

Focused language tests passed (1 file, 7 tests); the specified `tests/ai-studio.test.tsx` path did not exist and was not run.

## Resume checklist: viewer fallbacks and RTL spacing

- [x] `src/components/vision-studio.tsx`: localized missing-thumbnail and metadata labels and used logical end spacing for download controls. Reviewed `src/components/result-viewer.tsx` OCR and association branches for localized status handling. The image canvas remains explicitly LTR; coordinates, boxes and stored predictions are unchanged.
- [ ] User-supplied filenames/classes and unknown technical diagnostics deliberately remain original. Responsive/RTL appearance and authenticated OCR interactions still require visual acceptance.
- [ ] Next: `src/components/knowledge-manager.tsx` — finish remaining association, CSV guidance and accessibility/count strings. Then Settings/shared dialogs and other known checklist gaps.

Focused viewer tests passed (3 files, 12 tests), and language tests passed (1 file, 7 tests). No image or result artifacts were modified.

## Resume checklist: Knowledge Base association and CSV controls

- [x] `src/components/knowledge-manager.tsx`, `src/lib/i18n-knowledge.ts`: localized class-association and field-reorder accessible names, standard CSV mapping field labels and preview counts. Custom field labels and CSV column names remain user data; logical spacing supports both directions.
- [ ] Unrecognized server/CSV row diagnostic codes retain original details; authenticated CSV and field-control visual acceptance is pending.
- [ ] Next: `src/app/(platform)/system-status/page.tsx` and shared Settings/confirmation components — finish localized counts, diagnostics and accessibility, followed by other route-specific checklist gaps.

Focused Knowledge Base/language tests passed (2 files, 10 tests). No records were changed.

## Resume checklist: System Status counts

- [x] `src/app/(platform)/system-status/page.tsx`: localized migration, job, CPU, storage-file and diagnostic counts using the existing language-aware number formatter. Storage paths and dry-run diagnostic behavior are unchanged.
- [ ] Device names and unknown diagnostic area names remain original system metadata; actual theme/mobile/RTL acceptance is pending.
- [ ] Next: `src/app/(platform)/[section]/page.tsx` and its shared components — inspect Settings, offline, empty and accessibility labels, then return to the other remaining route checklist items.

Focused language tests passed (1 file, 7 tests); the specified `tests/platform.test.ts` path did not exist and was not run.

## Resume checklist: Settings and shared controls

- [x] `src/app/(platform)/[section]/page.tsx`: reviewed Settings copy and confirmed existing centralized translations cover its visible headings and guidance.
- [x] `src/components/ui/status-badge.tsx`, `src/lib/i18n.ts`: translated additional inference, cancellation, draft and error status codes. `src/components/ui/file-dropzone.tsx`: translated preview accessibility label, localized selected count and used logical text alignment; filenames remain unchanged.
- [ ] Unknown statuses continue to display their original machine value; browser validation of dialogs, upload controls and RTL remains pending.
- [ ] Next: `src/components/dataset-details.tsx` and `src/components/dataset-explorer.tsx` — inspect remaining known import/validation/summary copy and accessibility, then continue remaining route gaps.

Focused language and prediction selection tests passed (2 files, 12 tests). No files were uploaded.

## Resume checklist: dataset split summaries

- [x] `src/components/dataset-details.tsx`, `src/components/dataset-explorer.tsx`: localized known train/validation/test split labels and displayed split counts. Unknown split keys, image names and original validator diagnostics remain unchanged.
- [ ] Unknown import/validation diagnostics still require structured codes for specific Arabic guidance; authenticated dataset preview and RTL acceptance remain pending.
- [ ] Next: `src/components/image-library.tsx` and image-source components (find actual filenames), then Results and remaining route/shared content.

Focused language tests passed (1 file, 7 tests); the specified `tests/dataset-validation.test.ts` path did not exist and was not run.

## Resume checklist: image gallery and sources

- [x] `src/components/image-library-gallery.tsx`, `src/components/library-image-card.tsx`, `src/components/image-organizer.tsx`, `src/lib/i18n.ts`: localized gallery counts, filters, image selection/preview accessibility, dates, image actions/confirmations, source/batch controls and failure summaries. Filenames, source names and saved values remain unchanged; deletion remains explicitly destructive.
- [ ] Image/source API-specific errors still retain original technical details without per-error codes. Authenticated gallery/mobile/RTL acceptance remains pending.
- [ ] Next: `src/components/results-list.tsx` and `src/components/result-viewer.tsx` — inspect remaining Results strings, then audit dataset import/classes and other previously listed route gaps.

Focused language and prediction selection tests passed (2 files, 12 tests); no owner images or records were changed.

## Resume checklist: Results and OCR review

- [x] `src/components/results-list.tsx`, `src/components/result-viewer.tsx`: reviewed current list controls and OCR/association/link states. They use localized labels and preserve original technical errors, OCR values and historical snapshots; no changes were needed in this group.
- [ ] Unknown OCR/backend diagnostics still need specific stable codes; real authenticated save/reopen and visual checks remain pending. No automatic OCR reliability claim is made.
- [ ] Next: dataset import/classes components — inspect remaining user-facing validation, dynamic statuses and accessibility; continue other unchecked route-specific items.

## Resume checklist: class browser and presentation

- [x] `src/components/class-browser.tsx`, `src/components/class-color-editor.tsx`, `src/lib/i18n.ts`: localized class search/filter accessibility, counts, color control, save state and failure summary. User class names and YOLO mappings remain unchanged.
- [ ] Specific backend class-save validation details remain original diagnostics; authenticated class editor and RTL visual acceptance are pending.
- [ ] Next: `src/components/dataset-management.tsx` — localize dataset metadata actions, confirmations, associated model/job headings and failure summaries. Then remaining route-specific checklist items.

Focused language and class-color tests passed (2 files, 9 tests). No classes were edited in the database.

## Resume checklist: dataset management

- [x] `src/components/dataset-management.tsx`, `src/lib/i18n.ts`: localized metadata placeholder, archive/restore confirmation, associated model/job summaries, job states and update/validation failure summary; original diagnostics remain available. No dataset or training data changed.
- [ ] Dataset-specific API diagnostics still need stable codes for detailed Arabic messages; authenticated form/RTL acceptance remains pending.
- [ ] Next: `src/components/dataset-importer.tsx`, then remaining project/settings route and shared-component gaps; run final checks after source changes.

Focused language tests passed (1 file, 7 tests); the requested `tests/dataset-import.test.ts` path did not exist and was not run.

## Resume checklist: dataset import review

- [x] `src/components/dataset-importer.tsx`: reviewed existing progress and structured import error translations. Known import codes are localized and technical diagnostics remain accessible; user dataset names and paths are not translated.
- [ ] Historical/unknown import issue messages have no stable code and remain original. Real authenticated import/RTL acceptance remains pending.
- [ ] Next: route bodies in `src/app/(platform)/analysis-jobs/page.tsx`, `knowledge-base/page.tsx`, `quick-test/page.tsx`, `image-sources/page.tsx`, `models/page.tsx`, `results/page.tsx`, `projects/page.tsx`, `classes/page.tsx` and `datasets/page.tsx` contain literal English guidance; translate those with centralized keys. Then review shared forms/job history and dashboard activity.

## Resume checklist: protected route guidance

- [x] Localized literal route guidance and empty states in `analysis-jobs/page.tsx`, `knowledge-base/page.tsx`, `quick-test/page.tsx`, `image-sources/page.tsx`, `models/page.tsx`, `results/page.tsx`, `projects/page.tsx`, `classes/page.tsx` and `datasets/page.tsx`, using `src/lib/i18n.ts`. The knowledge guidance still explicitly distinguishes OCR suggestions from verified identity.
- [ ] Model/job names precomputed as English fallback labels and server-origin metadata still need locale-aware rendering. Authenticated visual acceptance for all these protected routes remains pending.
- [ ] Next: `src/components/catalog-form.tsx`, `src/components/job-history.tsx` and `src/app/(platform)/dashboard/page.tsx` — localize remaining forms, job history and activity labels with stable codes; then continue remaining route checklist.

Focused language/identifier tests passed (2 files, 12 tests). No inference or owner data changes.

## Resume checklist: catalog forms

- [x] `src/components/catalog-form.tsx`, `src/lib/i18n.ts`: localized shared model, image, class, source and knowledge-field forms; upload/saving progress and success counts are rendered from stable state, while user-provided values remain unchanged. Unknown field errors receive a localized review prompt and the server error remains in technical details.
- [ ] Specific catalog field-validation codes and per-field explanations still need server support; the current generic prompt does not claim the specific cause. Authenticated upload and form acceptance remain pending.
- [ ] Next: `src/components/job-history.tsx` — localize lifecycle, filters, dates, actions, confirmations and safe error summaries. Then dashboard activity and any remaining route/shared content.

Focused language and mocked upload-reuse tests passed (2 files, 9 tests); no actual upload was performed.

## Resume checklist: job history

- [x] `src/components/job-history.tsx`, `src/lib/i18n.ts`: localized history filters, status labels, timestamps/durations, configuration fallback, actions and confirmation copy, counts and missing/error summaries. Destructive deletion remains explicit. Original configurations, logs, job names and diagnostics remain unchanged.
- [ ] Log content, unknown backend errors and names generated before reaching the component remain original; authenticated job-action and RTL acceptance remains pending.
- [ ] Next: `src/app/(platform)/dashboard/page.tsx` — localize known activity action codes and timestamps without translating activity details or project names. Then inspect remaining routes and run checks.

Focused language tests passed (1 file, 7 tests); `tests/management.test.ts` was absent and was not run.

## Resume checklist: dashboard activity

- [x] `src/app/(platform)/dashboard/page.tsx`, `src/components/language-provider.tsx`, `src/lib/i18n.ts`: localized known stable activity codes, system fallback, counts and dates. Unknown action codes remain visible and activity details/project names are unchanged.
- [ ] Authenticated dashboard, mixed-direction activity details and theme/mobile visual acceptance remain pending.
- [ ] Next: inspect the remaining source for literal visible UI text, prioritizing `src/components/identifier-config-fields.tsx`, `src/components/project-editor.tsx`, `src/components/training-job-detail.tsx` and other still-unchecked files; then run full checks.

Focused language/project-journey tests passed (2 files, 11 tests); no activities were written.

## Resume checklist: project dependencies and identifier review

- [x] `src/components/project-editor.tsx`: localized known dependency labels and counts in the deletion-blocked explanation; deletion rules remain unchanged. Reviewed `identifier-config-fields.tsx` and `training-job-detail.tsx` localized UI and technical error fallbacks.
- [ ] Unknown dependency keys and backend engine details remain original technical data. Authenticated identifier configuration, training monitor and RTL acceptance remain pending.
- [ ] Next: inspect remaining shared components for literal user-facing English, including `src/components/job-history.tsx` log/retry feedback and any route forms. Then run full typecheck, lint, Vitest, relevant Python tests and production build.

Focused project-editor/language tests passed (2 files, 8 tests). No projects or settings were changed.

## Resume checklist: model rename control

- [x] `src/components/rename-model.tsx`: localized the Evaluation rename form and failure summary; known model validation codes provide localized details, and the original server diagnostic remains accessible. Model names and relationships are unchanged.
- [ ] `src/components/job-draft-form.tsx` contains English strings but currently has no import/call site; confirm whether it is intentionally unused before changing legacy behavior. Other unknown technical errors and generated model/job fallbacks remain pending.
- [ ] Next: check actual route `src/components/job-history.tsx` log/retry feedback, training origin labels and other remaining shared controls; then run full checks.

Focused language/model presentation tests passed (2 files, 11 tests). No model was renamed.

## Resume checklist: training source metadata

- [x] `src/app/(platform)/training-jobs/page.tsx`, `src/components/advanced-training-studio.tsx`, `src/lib/i18n.ts`: switched generated training-source origin labels to stable codes and localized them, including unnamed interrupted-run fallback; stored names and configuration are unchanged.
- [ ] Other server-generated fallback model/job names remain English in some lists. Unknown logs and engine diagnostics still use original technical text.
- [ ] Next: job-history log/error presentation and remaining generated fallback names; then run full checks.

Focused training/language tests passed (2 files, 10 tests); no training started.

## Resume checklist: job-history diagnostics

- [x] `src/components/job-history.tsx`, `src/lib/i18n.ts`: added localized log/retry/error context while preserving raw logs and unknown server details. No retry, log request or job mutation was performed.
- [ ] Exact individual backend error guidance and server-generated legacy names remain incomplete; protected-page acceptance is pending.
- [ ] Next: continue generated model/job fallback names and remaining route controls. Run typecheck, lint, full Vitest, Python tests and production build after the final source changes.

Focused language/prediction-workflow tests passed (2 files, 12 tests); prediction tests are isolated and do not establish an authenticated browser upload.

## Resume checklist: saved result detail

- [x] `src/app/(platform)/results/[id]/page.tsx`, `src/components/language-provider.tsx`, `src/lib/i18n.ts`: localized the result-detail heading metadata, dates, unavailable state and generated legacy job/model names; explicit names, predictions and record snapshots are preserved.
- [ ] Other routes still precompute English legacy names (`src/server/jobs/history.ts`, `src/server/evaluation/load.ts`, model/prediction/results selectors). Unknown error details remain original; authenticated result reopen/RTL visual acceptance remains pending.
- [ ] Next: generated fallback names in job history and model selectors, then verify remaining forms and run full checks.

Focused language/identifier persistence tests passed (2 files, 8 tests); persistence tests use isolated data and do not constitute real browser OCR verification.

## Resume checklist: legacy job history names

- [x] `src/server/jobs/history.ts`, `src/components/job-history.tsx`: history now carries the original nullable stored job name and uses a localized display fallback for unnamed jobs. The existing canonical name is retained for deletion confirmation and API behavior.
- [ ] Model fallbacks in model registry, evaluation and prediction selectors remain precomputed in English. Some logs and unknown technical diagnostics remain untranslated.
- [ ] Next: `src/components/evaluation-dashboard.tsx` and `src/server/evaluation/load.ts` — localize model and missing dataset fallback display using stored metadata, without changing real names or comparison values. Then address model/prediction selectors and run final checks.

Focused model/language tests passed (2 files, 11 tests). No jobs were modified.

## Resume checklist: Evaluation fallback names

- [x] `src/components/evaluation-dashboard.tsx`: localized generated model names, missing-dataset labels and known model status badges in selectors and comparisons using existing stored metadata. Comparison identities and metric values are unchanged; rename still uses the existing internal name.
- [ ] Other model/prediction selectors still precompute English legacy names; backend-derived configuration strings and unknown plot metadata remain original. Authenticated chart/RTL acceptance remains pending.
- [ ] Next: `src/app/(platform)/models/page.tsx`, `src/components/model-registry.tsx`, `src/app/(platform)/analysis-jobs/page.tsx`, `src/app/(platform)/quick-test/page.tsx` — carry original model metadata to locale-aware selectors while preserving IDs and trust checks. Then run final checks.

Focused language/model presentation tests passed (2 files, 11 tests). No evaluation data changed.

## Resume checklist: model selector fallbacks

- [x] `src/app/(platform)/models/page.tsx`, `src/components/model-registry.tsx`, `src/app/(platform)/analysis-jobs/page.tsx`, `src/components/ai-studio.tsx`, `src/app/(platform)/quick-test/page.tsx`, `src/components/quick-test-model.tsx`: supplied original model metadata for locale-aware fallback display in the registry and prediction selectors. Existing model IDs, trust checks, stored names and API confirmation values remain unchanged.
- [ ] Other server-generated display names in Results and job history model references still use English legacy fallbacks. Unknown technical errors need stable codes. No authenticated model-selection or prediction flow has been verified.
- [ ] Next: Results and job-history model-reference fallbacks, then run full checks and document remaining untranslated content.

Focused language, mocked selection UI and model presentation tests passed (3 files, 16 tests); no model or image was modified.

## Resume checklist: Results and history model names

- [x] `src/server/jobs/history.ts`, `src/components/job-history.tsx`, `src/app/(platform)/results/page.tsx`, `src/components/results-list.tsx`: localized generated legacy model and result names at display time; model filter values and canonical deletion-confirmation names remain unchanged.
- [ ] Other server or engine diagnostics without structured codes remain original; authenticated browsing, filtering, result reopen and RTL acceptance remain pending.
- [ ] Next: inspect remaining route-specific literal text and then run typecheck, ESLint, full Vitest, Python suite and production build after final source changes.

Focused language/model/isolated persistence tests passed (3 files, 12 tests). No saved results were modified.

## Resume checklist: catalog field validation codes

- [x] `src/app/api/projects/[id]/catalog/route.ts`, `src/components/catalog-form.tsx`, `src/lib/i18n.ts`: added backward-compatible stable codes and maximum-length metadata for known catalog validation and duplicate errors, and localized their field-level explanations. Existing response text, authorization and stored values are unchanged.
- [ ] Unknown server errors retain localized generic guidance plus original technical details; authenticated form acceptance remains pending.
- [ ] Next: remaining dynamic Prediction/job API validation (`src/app/api/jobs/route.ts`, `src/components/ai-studio.tsx`) and then repeat final checks because source changed after the prior build.

Focused language/mocked upload-reuse tests passed (2 files, 9 tests). Prior full checks before this group: typecheck, ESLint and build passed; Vitest 100 passed/2 optional real-output tests skipped; Python 27 passed (one existing deprecation warning). Re-run full checks after subsequent edits.

## Resume checklist: Prediction job validation

- [x] `src/app/api/jobs/route.ts`, `src/components/ai-studio.tsx`, `src/lib/i18n.ts`: added stable codes and localized summaries for unavailable projects/models, unready checkpoints, image selection and confidence/IoU/device validation. Existing API errors, project checks, trust validation and original diagnostics remain intact.
- [ ] Training-specific configuration validation fields not listed in `jobFieldKeys`, preflight exceptions and unknown engine errors still show original technical details. Authenticated real upload/inference and the reported disabled-button cause remain unverified.
- [ ] Next: `src/components/ai-studio.tsx` — translate remaining training configuration field codes; then run typecheck, lint, full Vitest, relevant Python tests and build after final source changes.

Focused mocked selection/prediction and language tests passed (3 files, 17 tests). No real upload, inference or training was performed.

## Resume checklist: training field messages

- [x] `src/lib/job-validation-message.ts`, `src/components/ai-studio.tsx`, `src/lib/i18n.ts`, `tests/language.test.tsx`: known training configuration field codes and prediction validation codes map to bilingual guidance, with tests for known and unknown codes. API values are not translated.
- [ ] Unknown exception messages, legacy uncoded responses, inactive legacy `src/components/job-draft-form.tsx`, and precomputed display names in some engine-driven data still need work. Protected browser acceptance and the owner's exact disabled-button reproduction remain pending; no browser access limitation prevents source changes.
- [ ] Next: inspect `src/components/ai-studio.tsx` and `src/server/training/prepare.ts` for uncoded preflight/start failures and map known cases without matching arbitrary messages; then inspect remaining route-specific English and repeat final checks after changes.

Focused language and mocked prediction-selection tests passed (2 files, 12 tests). Last full checks were before the latest catalog and job-validation edits and must be repeated.

## Resume checklist: training preparation errors

- [x] `src/server/training/prepare.ts`, `src/app/api/training/preflight/route.ts`, `src/app/api/jobs/route.ts`, `src/components/advanced-training-studio.tsx`, `src/lib/job-validation-message.ts`, `src/lib/i18n.ts`: structured known project, dataset, model and resume preparation failures and localized preflight/start guidance. Trust and resume checks, old error text, and unknown engine details remain intact; tests cover known code mapping.
- [ ] Failures originating from external engine exceptions and historical uncoded responses still require stable codes where appropriate. No training started.
- [ ] Next: other remaining route-specific literals, including job history retry/log responses, `src/components/job-draft-form.tsx` (currently unused), technical metadata and uncoded backend errors. Repeat final checks after source changes.

Focused preflight/language/prediction tests passed (3 files, 15 tests), followed by preflight/language tests (2 files, 10 tests). Browser acceptance remains pending; no local service is currently listening on ports 3000, 3001 or 8000.

## Resume checklist: model confirmation identity

- [x] `src/components/model-registry.tsx`: validation and deletion confirmations submit the stored model name when available, keeping the localized legacy fallback strictly presentational. Model IDs, validation and trust checks are unchanged.
- [ ] Browser acceptance for legacy-name models remains pending; continue other uncoded diagnostics and remaining UI literals before declaring completeness.
- [ ] Next: full checks for current changes, then resume the checklist at unknown engine diagnostics and remaining route-specific text. The current task is not complete.

## Resume checklist: portable package diagnostics

- [x] `src/server/models/portable-package.ts`, `src/app/api/models/packages/route.ts`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`, `tests/platform-management.test.ts`: known package size, entries, manifest, path, missing artifact and checksum failures now carry stable codes with Arabic guidance; original diagnostic details and integrity checks remain intact.
- [ ] ZIP/parser/schema exceptions and checkpoint engine diagnostics remain generic/technical until they can be classified by stable codes. Browser package import/validation acceptance remains pending.
- [ ] Next: structured checkpoint/trust failure codes in `src/app/api/models/[id]/validate/route.ts` and `src/server/models/readiness.ts`; then verify remaining UI and rerun all checks after source changes.

Focused platform-management/language tests passed (2 files, 11 tests). No model packages were imported or altered. Prior complete checks preceded this group and must be repeated.

## Resume checklist: checkpoint validation diagnostics

- [x] `src/server/models/validate-checkpoint.ts`, `src/app/api/models/[id]/validate/route.ts`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`: structured known path, checksum, local trust and engine-rejection errors with localized guidance. Actual validation, checksum and authorization requirements are unchanged.
- [ ] Unclassified filesystem/engine errors remain original technical details. The unused `src/components/job-draft-form.tsx` contains English; known `job-history.tsx` server-provided logs and unstructured API exceptions remain technical. Protected-page visual acceptance is pending.
- [ ] Next: inspect remaining actual source literals and uncoded dynamic errors; run final checks after the final source edit. Do not mark overall translation complete without that work.

Focused trust/platform/language tests passed (3 files, 12 tests). No checkpoints were validated or modified.

## Resume checklist: Prediction and training concept labels

- [x] `src/components/ai-studio.tsx`, `src/lib/i18n.ts`: localized previously literal training/inference concept labels, CUDA availability, placeholder and image-selection counts. File selections, device choice and submission behavior are unchanged.
- [ ] Unknown engine messages and uncoded job/server responses remain original technical text. Protected real upload, progress and RTL visual acceptance are pending.
- [ ] Next: inspect `src/components/ai-studio.tsx` remaining dynamic engine status and error branches, then any other actual route literals. Repeat all final checks following the latest edits.

Focused language and mocked prediction selection tests passed (2 files, 12 tests). No images were uploaded.

## Resume checklist: Prediction engine display

- [x] `src/components/ai-studio.tsx`, `src/lib/i18n.ts`: localized the connected/hardware-unavailable display while preserving device names and the existing engine availability and disabled-state logic.
- [ ] Historical uncoded API/engine error text remains technical; real authenticated prediction and owner-reported disabled-button reproduction remain pending. No local services are listening, and no approval restriction was bypassed.
- [ ] Next: remaining actual route UI literals and unclassified API errors; rerun complete checks after source changes.

Focused language and mocked prediction-selection tests passed (2 files, 12 tests). No engine call or image upload was initiated.

## Resume checklist: Training Studio artifact guidance

- [x] `src/components/advanced-training-studio.tsx`, `src/lib/i18n.ts`: localized the final training-artifact and evaluation guidance text. No training artifacts were changed.
- [ ] Remaining known untranslated areas: unstructured exception/engine diagnostics in `src/server/models/readiness.ts`, `src/server/models/validate-checkpoint.ts`, `src/server/training/prepare.ts` and API callers; raw training/configuration metadata and unrecognized plot names in `src/components/evaluation-dashboard.tsx`; user-visible generated source/origin metadata in `src/components/model-registry.tsx`; inactive `src/components/job-draft-form.tsx`; and full route-by-route rendered/RTL acceptance. Unknown user data, filenames and technical diagnostic details should not be blindly translated.
- [ ] Next: `src/app/(platform)/models/page.tsx` and `src/components/model-registry.tsx` — localize known provenance origin codes while preserving custom provenance. Then continue the remaining route/error checklist and rerun final checks.

Focused Training Studio/language tests passed (2 files, 10 tests). The full tests/build recorded earlier predate the latest package/checkpoint and Prediction edits and must be repeated.

## Resume checklist: model provenance

- [x] `src/app/(platform)/models/page.tsx`, `src/components/model-registry.tsx`, `src/lib/i18n.ts`: localized known local, imported, portable-package and training provenance codes; unknown/custom provenance remains unchanged.
- [ ] Raw experiment metadata, legacy unknown origins and engine diagnostics remain original. Full browser/RTL acceptance is pending.
- [ ] Next: `src/components/evaluation-dashboard.tsx`, `src/server/evaluation/load.ts` — localize known generated auto-selected training configuration values without changing saved measurements, then continue remaining uncoded errors and verification.

Focused model/language tests passed (2 files, 11 tests); no model metadata changed.

## Resume checklist: Evaluation automatic settings

- [x] `src/server/evaluation/load.ts`, `src/lib/evaluation-data.ts`, `src/components/evaluation-dashboard.tsx`, `src/lib/i18n.ts`: added separate structured values for automatically resolved optimizer settings so their labels can be localized without parsing or modifying saved configuration strings or metrics.
- [ ] Unknown saved configuration/provenance values and plot metadata remain original. Chart/RTL and authenticated visual acceptance remain pending.
- [ ] Next: inspect other remaining actual route text and uncoded engine/API errors, then repeat all verification after final changes.

Focused Evaluation/language tests passed (2 files, 8 tests). No evaluation artifacts or stored configurations changed.

Focused rendered Evaluation test additionally verified that an actual Arabic component displays the structured auto-selected value while preserving its number and omitting the generated English prefix (1 test passed).

## Resume checklist: Evaluation boundaries and theme accessibility

- [x] `src/app/(platform)/evaluation/error.tsx`, `src/app/(platform)/evaluation/loading.tsx`, `src/components/theme-toggle.tsx`, `src/lib/i18n.ts`: localized Evaluation loading/error states and theme toggle accessibility text. Theme persistence and toggle behavior are unchanged.
- [ ] Dynamic API/engine exceptions, historical metadata and any other overlooked route text require further code-level inspection. Browser acceptance remains pending because no local web/engine service is listening; the earlier rejected isolated preview was not retried or bypassed.
- [ ] Next: inspect `src/app/(platform)/evaluation/page.tsx`, other route error/loading boundaries, and `src/components/job-draft-form.tsx` usage; then repeat complete checks following the latest source changes.

Focused Evaluation/language tests passed (2 files, 8 tests). Full checks reported earlier predate this group.

## Resume checklist: training detail heading

- [x] `src/app/(platform)/training-jobs/[id]/page.tsx`, `src/components/training-job-detail.tsx`, `src/lib/i18n.ts`: localized the detail-page description and generated legacy job heading, including after polling. Job IDs and stored names remain unchanged. Shared platform error/loading boundaries were inspected and already use centralized translations.
- [ ] `src/components/job-draft-form.tsx` is unused by the actual route inventory and still contains English. Remaining dynamic uncoded backend/engine diagnostics and generated metadata require further work; visual acceptance is pending.
- [ ] Next: inspect the remaining actual route/component literals, especially model registry technical labels and job-monitor exception text, then repeat all checks after source changes.

Focused language/model presentation tests passed (2 files, 11 tests). No training job was modified.

## Resume checklist: legacy draft form

- [x] `src/components/job-draft-form.tsx`, `src/lib/i18n.ts`: localized the previously unused draft form's labels, presets, actions and feedback. Technical server error details remain available; form values and execution behavior remain unchanged.
- [ ] Remaining known gaps are specific uncoded engine/API exception messages, technical metadata, and full protected-route/RTL visual review. No authenticated browser flow has been run in this continuation.
- [ ] Next: `src/components/training-job-detail.tsx` and API monitor/cancel handlers — classify known engine/offline failures with stable codes where available; then inspect other remaining route literals and repeat final checks.

Focused language tests passed (1 file, 7 tests); no draft job was created.

## Resume checklist: training monitor failure

- [x] `src/components/training-job-detail.tsx`: added a localized failure summary while retaining the original engine error under technical details. Monitoring, cancellation and job status logic are unchanged.
- [ ] Monitor/cancellation API responses without codes and engine exceptions retain original technical text; authenticated monitor and RTL acceptance remain pending.
- [ ] Next: `src/app/(platform)/training-jobs/[id]/page.tsx` and other actual route output have been addressed; continue checking known unstructured engine/API failures, metadata and remaining user-facing literals, then repeat full checks.

Focused language/preflight tests passed (2 files, 10 tests); no job was started or cancelled.

## Resume checklist: representative rendered controls

- [x] `tests/route-controls-language.test.tsx`: added a rendered Arabic check for catalog forms, class search, training history, image gallery and theme accessibility, including global RTL direction. These are isolated component tests, not authenticated browser acceptance.
- [ ] Equivalent rendered coverage remains incomplete for other route bodies, real authenticated prediction, mobile layouts and themes. Known uncoded backend/engine diagnostics remain technical.
- [ ] Next: continue remaining route-specific rendered coverage and localized error handling; rerun typecheck, ESLint, full Vitest, Python and build after final changes.

Focused route-control test passed (1 test); no owner data was accessed.

## Current continuation status and exact resume point

**Implementation remains incomplete.** The work below is not blocked by browser access; do not mark the Arabic interface complete.

- [x] Implemented additional localized Training Studio, preflight, model and checkpoint validation, Evaluation, dataset/class, project, image library, Prediction, Results, Knowledge Base and shared-control text as recorded in the checkpoints above.
- [x] Source-level RTL checks preserve the viewer's LTR image canvas and stored bounding-box geometry. Language switching and representative component controls have automated checks; this is not visual acceptance of every route.
- [ ] **Next file:** `src/server/models/readiness.ts` — introduce stable readiness failure reason codes (unverified, incompatible format/architecture, missing/invalid artifact, failed manifest/checksum) without weakening trust checks; propagate them through `src/server/models/validate-checkpoint.ts`, `src/server/training/prepare.ts`, `src/app/api/jobs/route.ts`, and their client mappings. Retain original technical diagnostics and existing readiness labels/API behavior.
- [ ] Then inspect and classify remaining unstructured model-package ZIP/schema exceptions in `src/server/models/portable-package.ts`, monitor/cancellation errors in `src/app/api/jobs/[id]/route.ts` and `src/app/api/jobs/[id]/monitor/route.ts`, and uncoded dataset/Knowledge Base API validation errors. Avoid matching arbitrary English text.
- [ ] Inspect remaining technical metadata and generated values in `src/components/evaluation-dashboard.tsx`, `src/components/model-registry.tsx`, `src/components/job-history.tsx`, and Prediction/result components. Unknown engine logs and user-supplied names, class labels, paths, filenames and identifiers must not be automatically translated.
- [ ] Complete actual rendered-route coverage beyond the representative component tests, including dialogs, charts, narrow layouts, both themes, persisted language and mixed-direction text. The source review is not an exhaustive proof that all user-facing strings are translated.
- [ ] Authenticated browser acceptance of dashboard, datasets, training, registry, Evaluation, Prediction, image library, Knowledge Base and Results remains unverified. At this check no LocalVision service was listening on ports 3000, 3001 or 8000 and the in-app browser had no existing tab/session. A prior automated approval review rejected an isolated preview-server launch as blocked by policy without further detail; it was not bypassed.
- [ ] The owner's reported disabled Prediction button has not been reproduced in an authenticated browser. Mocked selection tests do not establish its root cause or verify a real upload. No inference was run in this continuation.

Latest checks after the final source changes: typecheck passed; ESLint passed; full Vitest **40 files / 103 tests passed**, including two isolated tests consuming previously saved real prediction output with mocked authorization; Python **27 passed** with one existing Starlette/httpx deprecation warning; production build passed. Tests did not constitute real browser upload or new inference. No new schema migration, training, owner database reset, staging, commit or push was performed. The AI engine must be restarted to load the earlier additive preflight issue-code contract.

## Resume checklist: model readiness reason codes

- [x] `src/server/models/readiness.ts`, `src/server/models/validate-checkpoint.ts`, `src/server/training/prepare.ts`, `src/app/api/jobs/route.ts`, `src/lib/job-validation-message.ts`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`: added stable reason codes and localized guidance for unverified, invalid, incompatible, missing-artifact and failed-manifest states. Trust conditions and original diagnostics are unchanged.
- [ ] Next: `src/server/models/portable-package.ts` and `src/app/api/models/packages/route.ts` — classify malformed ZIP and manifest-schema failures safely without guessing arbitrary messages, then inspect remaining uncoded monitor/cancellation and dataset/Knowledge Base validation failures.
- [ ] The complete protected-route RTL/theme/mobile review and actual authenticated prediction remain pending; unknown technical logs and owner-supplied data stay unchanged.

Focused trust, language and training preflight tests passed (3 files, 11 tests). Previous full checks predate this change and must be repeated.

## Resume checklist: malformed model packages

- [x] `src/server/models/portable-package.ts`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`, `tests/platform-management.test.ts`: classify malformed ZIP and invalid manifest/schema as stable package errors, with localized guidance and a focused malformed archive regression test.
- [x] `tests/model-trust.test.ts`: verifies missing-artifact and failed-manifest reason codes while retaining the original trust checks.
- [ ] Next: `src/app/api/jobs/[id]/route.ts` and `src/app/api/jobs/[id]/monitor/route.ts` — structured monitor/cancellation errors and localized client handling. Then remaining dataset/Knowledge Base uncoded validation and route checks.
- [ ] Previous full checks predate these changes; repeat after completing the implementation. No package or model artifact was altered.

Focused model trust, platform-management and language tests passed (3 files, 12 tests).

## Resume checklist: monitor and cancellation diagnostics

- [x] `src/app/api/jobs/[id]/route.ts`, `src/app/api/jobs/[id]/monitor/route.ts`, `src/components/training-job-detail.tsx`, `src/lib/job-validation-message.ts`, `src/lib/i18n.ts`: added structured codes and localized guidance for known missing-job, invalid run reference, inactive cancellation and engine cancellation failures. Existing access checks, states and technical errors are preserved.
- [ ] Next: `src/app/api/projects/[id]/knowledge/route.ts` and `src/components/knowledge-manager.tsx` — inspect remaining uncoded CSV row/association validation and upload read errors, followed by dataset validation exceptions and remaining route coverage.
- [ ] No browser or real prediction/training was performed. Previous full verification predates this source change and must be repeated.

Focused language and preflight tests passed (2 files, 10 tests).

## Resume checklist: Knowledge Base association and CSV reading

- [x] `src/app/api/projects/[id]/knowledge/route.ts`, `src/components/knowledge-manager.tsx`, `src/lib/i18n-knowledge.ts`: added a stable invalid-class association code and localized CSV read failure, including a previously unhandled file-read rejection. Existing class/project validation and CSV contents remain unchanged.
- [ ] Next: dataset API validation exceptions in `src/app/api/projects/[id]/datasets/import/route.ts`, `src/app/api/datasets/[id]/route.ts` and their client displays; then remaining route/RTL checks and final verification.
- [ ] Browser acceptance and the actual authenticated Prediction scenario remain pending; previous full checks predate this source group.

Focused Knowledge Base/language tests passed (2 files, 10 tests). No CSV or records were imported.

## Resume checklist: dataset management diagnostics

- [x] `src/app/api/datasets/[id]/route.ts`, `src/app/api/dataset-groups/[id]/route.ts`, `src/components/dataset-management.tsx`, `src/components/dataset-details.tsx`, `src/lib/dataset-issues.ts`, `src/lib/i18n.ts`: added localized known metadata, missing dataset and duplicate-name codes, and translated revalidation-failure summaries while retaining the original detailed validation message.
- [ ] Archive/import failures originating from unknown ZIP or engine exceptions remain technical; actual revalidation and browser acceptance were not performed.
- [ ] Next: inspect remaining application UI and backend dynamic error paths, starting with `src/components/ai-studio.tsx` field error accessibility and `src/app/api/identifier-ocr/route.ts` / identifier linking errors. Repeat all checks after source changes.

Focused language tests passed (1 file, 7 tests); the specified dataset-issues test filename was absent. No dataset was changed or revalidated.

## Resume checklist: OCR and identifier feedback

- [x] `src/app/api/identifier-ocr/route.ts`, `src/app/api/identifier-association/route.ts`, `src/app/api/knowledge/links/route.ts`, `src/lib/i18n-viewer.ts`, `src/components/result-viewer.tsx`: added stable codes and localized known missing-result, conflict, detection, model, record and identifier errors. OCR retry and association feedback now stores translation keys so language changes update existing messages. Original predictions, lookup values, project scoping and snapshots remain unchanged.
- [ ] Unknown OCR/backend exceptions remain localized generic failures with original details. The real authenticated OCR/correction/save/reopen browser flow is unverified in this continuation.
- [ ] Next: continue other actual user-facing literals and uncoded backend errors, then full typecheck, lint, Vitest, Python and production build after final source changes.

Focused isolated identifier/viewer/language tests passed (3 files, 14 tests); these do not establish real automatic OCR matching.

## Latest verification and remaining implementation

**Still incomplete:** do not treat the bilingual task as finished. The next source task is `src/components/result-viewer.tsx` and `src/lib/i18n-viewer.ts`: audit generated image fallback labels, dynamic counts, and remaining OCR/association feedback when the language is changed; preserve filenames, identifiers, classes and predictions. Then inspect `src/components/ai-studio.tsx`, `src/components/advanced-training-studio.tsx` and dataset/Knowledge Base API paths for remaining uncoded errors or untranslated visible values. Unknown technical diagnostics should remain available, but known error cases should use stable codes.

- Typecheck and ESLint passed after the latest source changes.
- Full Vitest passed **40 files / 103 tests**, with both optional saved-real-output tests configured. Those tests use isolated databases and mocked authorization. An earlier concurrent full run timed out in the five-second isolated authentication test; a subsequent standalone full run passed.
- Python suite passed **27 tests** with one existing Starlette/httpx deprecation warning; no Python changes followed that run.
- Production build passed after the latest source changes.
- No local services were listening on ports 3000, 3001 or 8000 during the browser inventory check. The in-app browser had no authenticated tab, so protected routes, real upload/inference, manual OCR review and desktop/mobile RTL/theme visual acceptance remain unverified. The owner’s disabled-button scenario remains unreproduced; mocked selection tests do not establish a root cause.
- No migration, training, database reset, staging, commit or push occurred. Restart the AI engine to pick up the additive preflight issue-code change.

## Resume checklist: result summary counts

- [x] `src/components/result-viewer.tsx`, `src/lib/i18n-viewer.ts`: localized generated missing-image labels, detection/image counts and seconds; actual filenames, class names, detection values and exported prediction data remain unchanged.
- [ ] Next: `src/components/vision-studio.tsx` — localize dynamic counts/durations and split labels while preserving coordinate geometry and filenames. Then remaining route/error coverage and final verification.
- [ ] Full checks in the prior section predate this source change and must be repeated. Authenticated browser and real prediction acceptance remain pending.

Focused identifier/viewer/language tests passed (3 files, 14 tests).

## Resume checklist: Vision Studio counts and split labels

- [x] `src/components/vision-studio.tsx`: localized known dataset split labels and image/object counts. The canvas remains explicitly LTR and its coordinate calculations and saved data are unchanged.
- [ ] Next: `src/components/result-viewer.tsx` OCR/association numeric labels and `src/components/ai-studio.tsx` job-list generated fallback names, then remaining route/error coverage and final verification.
- [ ] Browser RTL, geometry, OCR and authenticated prediction acceptance remain pending; full tests/build must be repeated after the latest changes.

Focused viewer/canvas/language tests passed (4 files, 19 tests).

## Resume checklist: association and job-list labels

- [x] `src/components/result-viewer.tsx`, `src/components/ai-studio.tsx`: localized association detection indices and generated unnamed job headings using existing job metadata. Internal job IDs, names used by operations and prediction values remain unchanged.
- [ ] Next: finish remaining unclassified API/engine diagnostics and route-specific rendered coverage, starting at `src/app/api/base-models/[id]/route.ts` and `src/components/advanced-training-studio.tsx` download actions. Full checks must follow source changes.
- [ ] No authenticated browser upload, inference, OCR correction or visual RTL review was performed.

Focused mocked selection/identifier/language tests passed (3 files, 17 tests).

## Resume checklist: base-model actions

- [x] `src/app/api/base-models/[id]/route.ts`, `src/components/advanced-training-studio.tsx`, `src/lib/job-validation-message.ts`, `src/lib/i18n.ts`: localized known unsupported model, invalid action and active-training-use errors through stable codes. Engine diagnostics and existing install/cancel/remove safeguards remain unchanged.
- [ ] Next: classify remaining engine-origin download failure codes where the engine supplies structured data; inspect other untranslated visible values and repeat full checks after changes. Browser acceptance remains pending.

Focused training/language tests passed (2 files, 10 tests). No base model was installed, removed or downloaded.

## Resume checklist: base-model download states

- [x] `src/components/advanced-training-studio.tsx`, `src/lib/i18n.ts`: localized interrupted, invalid and cancelled download-state explanations using existing structured states. Unknown engine error text remains in technical details; no Python download behavior was changed.
- [ ] Next: audit remaining actual route literals and stable dynamic error codes, including `src/components/model-registry.tsx` and `src/components/job-history.tsx` historical technical details. Full checks must be repeated after the latest edits.
- [ ] Browser acceptance, real prediction and the original disabled-button reproduction are still pending; no engine download or training was initiated.

Focused training/language tests passed (2 files, 10 tests).

## Verification after base-model and viewer changes

- Typecheck, ESLint and production build passed after the latest source changes.
- Full Vitest passed **40 files / 103 tests** with `--maxWorkers=2` and both saved-real-output paths configured. The default-worker run timed out in two existing authentication tests at five seconds under the current load; the full reduced-worker run passed. These saved-output tests use isolated data and mocked authorization, not an authenticated browser or new inference.
- The Python suite previously passed **27 tests** with one existing Starlette/httpx deprecation warning; no Python files changed after that run.
- **Next source work:** `src/components/model-registry.tsx` and `src/components/job-history.tsx`: inspect remaining generated technical labels and known structured API error paths; then complete any remaining route-specific messages and rendered/RTL checks. Known unclassified engine/download exceptions remain technical details. No browser access issue blocks this source work.
- No local service was listening on ports 3000, 3001 or 8000 when browser availability was checked. The in-app browser had no authenticated session. Actual owner Prediction upload, OCR review/save/reopen and protected-page desktop/mobile RTL/theme acceptance remain unverified.
- No migration, training, database reset, staging, commit or push occurred. Restart the AI engine to load the earlier additive preflight code fields.

## Resume checklist: model technical labels

- [x] `src/components/model-registry.tsx`: localized Model ID and Version labels in expandable technical details; actual identifiers remain unchanged and direction-isolated.
- [ ] Next: `src/components/job-history.tsx` and `src/app/api/jobs/[id]/logs/route.ts` — distinguish known no-log and log-read errors using stable codes while retaining raw logs. Then continue remaining source/RTL checks and repeat verification after changes.

Focused model/language tests passed (2 files, 11 tests). Previous full checks predate this edit.

## Resume checklist: job log feedback

- [x] `src/app/api/jobs/[id]/logs/route.ts`, `src/components/job-history.tsx`, `src/lib/i18n.ts`: added stable missing-job/no-log feedback and localized log retrieval failure handling. Raw worker logs remain unchanged and accessible as technical details.
- [ ] Next: continue remaining unclassified engine/API exceptions and route-specific visible strings, then complete rendered/RTL coverage and repeat final checks. The authenticated browser track remains pending independently of source work.

Focused route-control/language tests passed (2 files, 8 tests). No job was modified.

## Latest checkpoint after job-log changes

**The bilingual implementation is not yet certified complete.** Next inspect `src/server/ai/client.ts` and the API callers in `src/app/api/base-models/[id]/route.ts` and `src/app/api/training/preflight/route.ts` for structured engine failure categories. Known status codes already have Arabic summaries, but uncategorized engine exceptions still surface as original English technical details. Then complete representative rendered checks for all route bodies and actual authenticated RTL/theme/mobile acceptance. Do not translate user names, identifiers, filenames or raw logs.

After the latest source edit: typecheck passed; ESLint passed; full Vitest passed **40 files / 103 tests** with two workers and both saved-real-output inputs. The default-worker full run earlier timed out in two authentication tests under load; the reduced-worker full run passed. Production build passed. The Python suite passed **27 tests** with one existing deprecation warning before these TypeScript-only edits. The saved-real-output tests use isolated data and mocked authorization, not a new real prediction or authenticated browser upload.

No local app or engine was listening on ports 3000, 3001 or 8000 at browser inventory time, and the in-app browser had no authenticated tab. Protected-page visual acceptance, the real owner Prediction scenario and its disabled-button cause remain unverified. An earlier automatic approval review rejected an isolated preview-server launch as blocked by policy without further detail; no bypass was attempted. Source translation work is not blocked by browser access.

No migration, retraining, database reset, staging, commit or push occurred. Restart the AI engine to load the additive preflight issue-code response.

## Continuation: engine failure classification

- [x] `src/server/ai/client.ts`: added stable categories for missing credentials, timeout, unreachable service, authentication, rejected requests, conflicts, busy engine, upstream failure and invalid responses. Failures remain failures; server diagnostics contain only category and bounded HTTP status, never engine response bodies, tokens or paths.
- [x] `src/app/api/base-models/route.ts`, `src/app/api/base-models/[id]/route.ts`, `src/app/api/training/preflight/route.ts`: return structured safe engine codes and meaningful HTTP statuses. `src/components/advanced-training-studio.tsx`, `src/lib/job-validation-message.ts` and `src/lib/i18n.ts` display English/Arabic messages.
- [x] `tests/engine-errors.test.ts`, `tests/engine-error-routes.test.ts`: cover transport/timeout/auth/HTTP/schema failures, sanitized logging and responses, translations, and failed API calls. Focused engine/preflight tests passed (3 files, 13 tests).
- [ ] Next: propagate these engine codes through other actual engine consumers, beginning with `src/app/api/jobs/route.ts` and `src/app/api/jobs/[id]/route.ts`, while preserving job lifecycle and safe diagnostics. Then continue remaining route-specific checklist.
- [ ] Auth timeout investigation: running the two affected tests alone with default settings passed (2 tests; approximately 1.8 s and 2.0 s). Previous full default-worker runs hit the five-second limit; reduced-worker full runs passed. This is consistent with load contention but does not by itself exclude all isolation issues; compare a new default-worker full run with the documented two-worker full run before concluding.
- [ ] Full checks and build must run after final changes. Browser and real authenticated Prediction acceptance remain pending independently of coding.

## Continuation: safe engine messages across workflows

- [x] `src/server/ai/safe-preflight.ts`, `src/app/api/training/preflight/route.ts`, `src/app/api/jobs/route.ts`: preflight messages are reconstructed from recognized codes; uncategorized engine strings are replaced with localized generic guidance and only a bounded category is logged. Readiness, warnings and original class names remain intact. Training submission returns a failure if preflight blocks it.
- [x] `src/server/ai/safe-base-model.ts`, base-model API routes: unstructured engine error/note content is withheld from browser responses; action data is limited to fields needed for the UI. Download state is not converted to success.
- [x] Job cancellation, model checkpoint validation, Quick Test and OCR retry now propagate safe engine categories; the relevant user interfaces map them to localized guidance. Existing access, model trust, cleanup and job states remain unchanged.
- [x] Focused engine/route, mocked selection, viewer and identifier tests passed; tests include fake secret/path values and verify they do not appear in serialized responses or server diagnostics.
- [ ] Next: inspect remaining engine-facing API consumers and route-level error displays, including `src/app/api/datasets/[id]/route.ts` and `src/components/dataset-management.tsx`; add tests and continue source checklist. Full final checks remain outstanding.
- [ ] Authentication investigation so far: affected tests passed alone with default settings, and a full default-worker run passed 42 files / 113 tests. Earlier default-worker five-second timeouts remain recorded; combined with earlier reduced-worker success this suggests resource contention but does not conclusively prove cause.

## Continuation: dataset revalidation failures

- [x] `src/app/api/datasets/[id]/route.ts`, `src/components/dataset-management.tsx`: engine transport/validation failures now return their structured safe failure rather than marking an existing dataset INVALID due solely to an engine failure. Actual local split-check failures still mark the dataset invalid, using a safe diagnostic category and bounded filesystem error code instead of raw exception text.
- [x] `tests/dataset-engine-error.test.ts`: verifies that engine failures do not update dataset state and that local split failures preserve the INVALID state without exposing fake secrets/paths. Focused dataset/engine tests passed.
- [ ] Next: inspect `src/components/quick-test-model.tsx`, `src/app/api/quick-tests/route.ts`, `src/app/api/identifier-ocr/route.ts`, and model validation for translated engine error states and safe details; then remaining route-rendered/RTL checks.
- [ ] No production dataset was revalidated or modified. Full final checks and browser acceptance remain pending.

## Continuation: preflight categories and confirmation messages

- [x] `ai/src/localvision_ai/api.py`, `src/lib/training-preflight-copy.ts`, `src/server/ai/safe-preflight.ts`: added distinct base-weights, custom-checkpoint and resume-checkpoint preflight codes without changing validation behavior. A focused Python test exercised missing base weights; original engine exceptions are retained inside the engine but not sent to the browser. Restart the AI engine to load the new codes.
- [x] `src/lib/action-error.ts`, `src/components/ui/confirm-action.tsx`, `src/components/ai-studio.tsx`, `src/components/model-registry.tsx`: confirmation dialogs show a translated structured failure and stay open on failure. Raw technical details are limited to the safe API response.
- [x] `tests/action-error-language.test.tsx` and `tests/training-preflight-language.test.tsx`: verify rendered Arabic engine failures and failed confirmation behavior. Focused tests passed.
- [ ] Next: inspect the remaining UI paths accepting dynamic engine output, especially saved-job status/errors in `src/server/ai/sync.ts` and `src/components/training-job-detail.tsx`, and ensure existing records are not rewritten or exposed with secrets. Then route/RTL tests and final checks.
- [ ] Browser acceptance remains separate; no local app/engine listeners were found on ports 3000, 3001 or 8000 in this continuation. No real Prediction upload or training was run.

## Continuation: Knowledge Base success feedback

- [x] `src/components/knowledge-manager.tsx`: the existing save-success message now follows language selection, and overview counts use the locale-aware formatter. Custom class and record names remain unchanged.
- [x] `tests/knowledge-success-language.test.tsx`: exercises a fictional mocked class-association action and checks Arabic success text while retaining the class name. No owner records were used.
- [ ] Next: add rendered Arabic checks for `src/components/model-registry.tsx`, `src/components/results-list.tsx` and `src/components/result-viewer.tsx`, then continue remaining actual UI and engine-status paths. Browser testing is separate and remains pending.
- [ ] The focused test passed (1 test). Full final checks remain outstanding.

## Continuation: registry and Results rendering checks

- [x] `tests/model-results-language.test.tsx`: rendered Arabic Model Registry and Results empty states and a fictional Result Viewer summary; verified the supplied class label remains unchanged. The viewer itself was mocked, so this is not visual/geometry acceptance.
- [ ] Next: inspect dynamic training/model error displays for safe localized messages and add any missing checks; complete the final documented worker/default-worker investigation and verification.
- [ ] Focused rendered test passed (1 test). No real model, image or result was changed.

## Continuation: localized engine feedback and rendered coverage

- [x] `src/components/advanced-training-studio.tsx`, `src/components/quick-test-model.tsx`, `src/components/result-viewer.tsx`: known engine failures show the selected-language summary without repeating the English API message. Raw base-download diagnostics are no longer sent to the browser; a localized engine-log instruction remains.
- [x] `tests/training-preflight-language.test.tsx`, `tests/knowledge-success-language.test.tsx`, `tests/model-results-language.test.tsx`: cover rendered Arabic engine failure, mocked Knowledge Base success, and representative registry/Results states while preserving fictional names/classes. These are component tests, not authenticated browser evidence.
- [ ] Next: inspect remaining engine worker/job status presentation and unclassified API failures without rewriting historical records; then run full final verification and report exact remaining translation gaps.
- [ ] Python preflight suite passed 6 tests with one existing deprecation warning; its run took 105 seconds under workstation load. No training or download was started.

## Continuation: worker failure summaries

- [x] `src/server/ai/public-job-error.ts`, jobs API routes, Quick Test API, `src/server/jobs/history.ts`, and the training-detail page: job summaries no longer forward arbitrary worker exception text. Existing database records and worker artifacts remain unchanged; job state, progress and structured engine metrics are preserved. Raw historical worker logs remain available through the existing authenticated log workflow and have not been modified.
- [x] Training, Prediction, Quick Test and history components show localized job-failure guidance. `tests/public-job-error.test.ts` verifies that a fictional secret/path is withheld from the summary and the original fixture is not mutated.
- [ ] Next: verify job summary API integration and any remaining user-facing literal/error paths; run the full final checks and document browser status. No owner jobs or logs were changed.
- [ ] Focused safe-job, mocked Prediction and Quick Test tests passed (3 files, 7 tests).

## Continuation: safe diagnostics and job API regression test

- [x] `src/server/ai/client.ts`: server diagnostics now include an allowlisted operation category and HTTP status, without request paths, engine bodies or credentials; recurring status checks do not flood logs.
- [x] `tests/public-job-route.test.ts`: checks an authenticated-route mock with a fictional secret in both stored and engine job errors; the response preserves failure state and omits both details. This test does not access an owner database.
- [ ] Next: complete final auth timeout comparison and full verification, then record route-by-route implementation/visual status and precise remaining gaps. No real authenticated browser upload has been verified.

## Continuation: Quick Test validation and saved result failures

- [x] `src/app/api/quick-tests/route.ts`, `src/app/api/quick-tests/[id]/route.ts`, `src/lib/job-validation-message.ts`, `src/lib/i18n.ts`, `src/components/quick-test-model.tsx`: added stable localized codes for invalid/unreadable images, settings, classes, model readiness, missing/unfinished results and manual link failures. Cancellation and save errors now use known categories; project boundaries and saved-record behavior remain unchanged.
- [x] `tests/quick-test-language.test.tsx`: a mocked image validation failure renders Arabic guidance without the duplicate English API message. Focused Quick Test/isolated identifier/job-route tests passed (3 files, 4 tests).
- [ ] Next: run final authentication worker-count comparison, typecheck, lint, full Vitest, Python tests and production build after the final source changes. The actual authenticated browser Prediction flow and visual RTL/theme/mobile review remain unverified.

## Continuation: recorded training settings

- [x] `src/lib/training-config-value.ts`, `src/components/advanced-training-studio.tsx`, `src/components/evaluation-dashboard.tsx`: translate known initialization, optimizer, cache and boolean values at presentation time while preserving arbitrary recorded or user-provided values. No configuration or metric is rewritten.
- [x] Focused language, Evaluation and preflight tests passed (3 files, 12 tests). The full Python suite passed 27 tests after the Python code change, with one existing deprecation warning.
- [ ] Next: final typecheck, lint, full Vitest in both default and documented two-worker configurations, and production build after this TypeScript change. Then update the route status matrix and exact remaining source paths; protected browser acceptance remains separate.

## Current continuation: verification and remaining work

### Implementation and route status

| Routes / components | Current implementation evidence | Remaining acceptance or work |
| --- | --- | --- |
| `/sign-in`, shared shell, Settings, System Status | Existing bilingual shell and status copy; language/theme tests | No authenticated or responsive visual review this continuation |
| `/projects`, `/projects/[id]` | Localized forms, overview and fallback labels; component tests | Unclassified server errors retain generic summaries; protected visual review pending |
| `/datasets`, `/datasets/[id]`, `/classes` | Localized importer, split summaries, metadata, class controls and known issue codes; rendered/focused tests | Unknown legacy diagnostics retain safe generic summaries or technical details; real import/revalidation and visual review not rerun |
| `/training-jobs`, `/training-jobs/[id]` | Engine and preflight codes, localized settings and monitor/confirmation states; Python and component tests | Unknown engine failure codes use safe generic guidance; actual training was not run; visual review pending |
| `/models`, `/evaluation` | Localized registry, known model/package failures, evaluation controls, stored setting values and fallbacks; rendered/focused tests | Unknown saved metadata and filenames remain original; chart/mobile/theme/RTL visual review pending |
| `/analysis-jobs`, `/quick-test`, `/image-sources`, `/images` | Localized selection, upload, Quick Test validation, engine states and gallery controls; mocked component tests | Owner’s exact disabled-button scenario, real authenticated upload/inference and visual review not performed |
| `/results`, `/results/[id]`, `/knowledge-base` | Localized result, OCR, association and record feedback; isolated mocked and saved-real-output tests | No authenticated browser correction/save/reopen in this continuation; historical worker logs remain in the existing authenticated log workflow and were not modified |

The route table records implementation and selected automated coverage, not a claim that every user-facing string has been exhaustively translated or visually accepted. Unknown engine response categories and legacy engine preflight responses are deliberately shown as safe generic guidance; technical values, owner names, class names, filenames, identifiers and historical logs are not automatically translated.

### Engine failures and data preservation

`src/server/ai/client.ts` now classifies missing credentials, timeout, unreachable engine, authentication failure, rejected request, conflict, busy service, upstream failure and invalid response. Safe diagnostics record only an allowlisted operation, category and HTTP status. Base-model/preflight callers and job, Quick Test, OCR, checkpoint and dataset callers propagate these codes with English/Arabic copy. Unknown preflight detail and base-model error strings are not returned to the browser. Known base-weight, custom-checkpoint and resume-checkpoint preflight failures now have distinct engine codes.

`src/server/ai/public-job-error.ts` prevents unstructured worker exception text from appearing in job summaries; existing database values and files are untouched. The existing explicitly requested authenticated worker-log inspection remains available and its historical contents were not redacted or modified. Dataset revalidation reports an engine failure without changing the stored dataset status; a real local split verification failure still marks it invalid using safe detail.

### Authentication timeout investigation

The earlier default-worker full runs timed out at the existing five-second limit in `tests/auth-isolation.test.ts` and, in one run, `tests/auth-origin-ports.test.ts`; these failures are not discarded. The tests use a randomly named temporary SQLite database for authentication and Vitest's default file isolation; no shared owner database was used. Running the two tests alone with default settings passed in approximately 2.0 s and 1.8 s. Two later default-worker full runs passed; in the final default run the same tests took 2.074 s and 1.327 s. The final two-worker full run passed with corresponding times of 0.690 s and 0.408 s. The prior 105-second focused Python run and variable suite timings indicate substantial workstation-load variation. Resource contention is the most plausible explanation; no application defect or cross-test isolation conflict was reproduced, but these timings do not prove an intermittent defect impossible. No test timeout was raised or weakened.

### Final checks and next action

- Typecheck, ESLint and Next.js production build passed after the last source changes.
- Full Vitest passed **48 files / 124 tests** with default workers and **48 files / 124 tests** with `--maxWorkers=2`; both used existing saved-real-output fixtures. Two tests use isolated databases and mocked authorization; they do not prove a fresh real inference.
- Full Python suite passed **27 tests**, including real Tesseract invocation where available, with one existing Starlette/httpx deprecation warning. No Python code changed after that run.
- No app or engine listener was found on ports 3000, 3001 or 8000. Authenticated browser, owner Prediction selection/upload/inference, OCR correction/save/reopen and protected-page RTL/theme/mobile visual checks remain unverified. The disabled-button root cause remains unknown.
- No new migration, training, owner-data reset, staging, commit or push was performed. The AI engine must be restarted to pick up its additive preflight codes; use the documented `npm run start:local` workflow when ready.
- Required publication review still includes the untracked migration directories `prisma/migrations/20261221180000_platform_management`, `prisma/migrations/20261222145557_knowledge_base_linking`, and `prisma/migrations/20261222150000_knowledge_model_class_map`.
- Exact next source action if continuing: inspect `src/app/api/datasets/[id]/explorer/route.ts` and `src/components/dataset-explorer.tsx` for remaining uncoded local file errors, then `src/app/api/models/[id]/package/route.ts` and `src/components/model-registry.tsx` for export error classification. Avoid forwarding raw filesystem exceptions; retain original artifacts and use safe category-only diagnostics. Continue route-by-route rendered checks rather than treating dictionary parity as exhaustive coverage.
- Browser work remains separate: start the owner-approved local services, use an authorized session without sharing credentials in chat, and manually check protected routes and Prediction. A previous automatic approval review rejected an isolated preview-server launch as blocked by policy without further detail; it was not bypassed.

## Continuation: dataset explorer error handling

- [x] `src/app/api/datasets/[id]/explorer/route.ts`, `src/components/dataset-explorer.tsx`, `src/lib/job-validation-message.ts`, `src/lib/i18n.ts`: known missing dataset, invalid split/page and browse failures now use localized codes. Filesystem exception text is no longer returned to the browser; server diagnostics record only a safe category. Retry and cancellation behavior remain available.
- [ ] Next: `src/app/api/models/[id]/package/route.ts` and `src/components/model-registry.tsx` — classify model package export errors without returning raw filesystem exceptions; preserve existing weights and export behavior. Then rerun all final checks.
- [ ] Focused dataset UI/import/YOLO tests passed (3 files, 14 tests); no dataset was modified.

## Continuation: safe model package export feedback

- [x] `src/server/models/portable-package.ts`, `src/app/api/models/[id]/package/route.ts`, `src/components/model-registry.tsx`, `src/lib/model-validation-message.ts`, `src/lib/i18n.ts`: package export failures now use safe stable codes and localized UI feedback; unexpected filesystem exception text is not returned. Successful package downloads retain their existing filename and data; the browser temporarily buffers the exported blob.
- [x] `tests/model-export-language.test.tsx`: verifies a mocked untrusted-export failure appears in Arabic without exposing raw server detail. Focused model/package/UI tests passed (3 files, 10 tests).
- [ ] Next: verify successful export response/download using a small isolated fixture, then repeat typecheck, lint, both full Vitest configurations and production build after these changes. No real model package was exported or altered.

The model export component test now covers both a localized failure and a successful download using a tiny fictional blob (2 tests passed). It did not read or duplicate an actual model package.

## Final verification for this continuation

### Completed in this continuation

- `src/server/ai/client.ts`: structured engine failure categories for credential configuration, network, timeout, auth, request rejection, conflict, busy engine, upstream failure and invalid response. Server-side diagnostics contain only an allowlisted operation, category and HTTP status; no token, request path, engine response body or raw exception is logged by this classifier.
- `src/app/api/base-models/route.ts`, `src/app/api/base-models/[id]/route.ts`, `src/app/api/training/preflight/route.ts`, `src/app/api/jobs/route.ts`, `src/app/api/jobs/[id]/route.ts`, `src/app/api/quick-tests/route.ts`, `src/app/api/identifier-ocr/route.ts`, `src/app/api/models/[id]/validate/route.ts`, and `src/app/api/datasets/[id]/route.ts` propagate safe failure codes and appropriate non-success statuses. The dataset revalidation path does not mark a dataset invalid simply because the engine failed to respond.
- `src/server/ai/safe-preflight.ts`, `src/server/ai/safe-base-model.ts`, `src/server/ai/public-job-error.ts`: avoid forwarding free-form engine/preflight/job exception text to browser summaries, while retaining existing database records and files. Known preflight codes retain specific English/Arabic guidance; older engines or unknown codes use safe generic guidance.
- `ai/src/localvision_ai/api.py`: distinct preflight reason codes for unavailable base weights, custom checkpoints and resume checkpoints; behavior and original engine-side exception information remain unchanged. Restart the engine to load these codes.
- `src/app/api/datasets/[id]/explorer/route.ts` and `src/app/api/models/[id]/package/route.ts`: classify known explorer/export errors and do not return raw filesystem exception text. `src/components/dataset-explorer.tsx` and `src/components/model-registry.tsx` show localized failure guidance. The export UI temporarily buffers the downloaded ZIP; tests used only a tiny fictional blob.
- Training, Evaluation, Quick Test, Prediction, Knowledge Base, job history and Results received additional localized statuses/validation and rendered-component tests. User-supplied names, classes, identifiers and prediction coordinates remain unchanged. Raw historical worker logs remain in the existing authenticated log workflow; their contents were not rewritten or classified by this work.

### Remaining source and acceptance work

This continuation does not certify complete Arabic coverage. `src/app/api/quick-tests/[id]/route.ts`, `src/app/api/knowledge/links/route.ts`, and `src/app/api/projects/[id]/knowledge/route.ts` still have some unclassified authorization or unexpected-failure responses; their UI generally shows localized generic summaries. `src/server/ai/sync.ts` retains original worker error text in the local database, while the updated job summaries withhold it. Existing authenticated raw log inspection can still show historical log contents. Unknown user-provided or historical metadata and log text are not automatically translated.

Exact next source action: inspect `src/app/api/quick-tests/[id]/route.ts` and `src/components/quick-test-model.tsx` for the remaining save/poll authorization and unexpected-error categories; then inspect `src/app/api/knowledge/links/route.ts` and `src/app/api/projects/[id]/knowledge/route.ts` for remaining uncoded unexpected failures. Add stable codes and safe category-only diagnostics without changing authorization, stored values or existing historical snapshots. Continue route-rendered tests rather than assuming translation-key parity proves complete coverage.

Protected browser acceptance is separate and remains pending. No service was listening on 3000, 3001 or 8000 in this continuation; no authenticated browser upload, prediction, OCR correction/save/reopen or desktop/mobile RTL/theme review was performed. The owner’s disabled Prediction button was not reproduced, and no root cause is claimed. A prior automatic approval review rejected an isolated preview-server launch as blocked by policy without additional detail; no bypass was attempted.

### Authentication timeout investigation

Earlier default-worker full runs timed out at the existing five-second limit in `tests/auth-isolation.test.ts` and `tests/auth-origin-ports.test.ts`. The tests passed alone and use an isolated random SQLite database plus Vitest file isolation; the owner database was not used. The final default-worker full run passed both, at **2.505 s** and **1.696 s** respectively; the final two-worker run passed them at **0.797 s** and **0.499 s**. Both entire suites passed. The slower default-worker timings and variable workstation load support resource contention as the likely cause; no cross-test collision or application defect was reproduced, but an intermittent issue cannot be ruled out. No timeout or security check was weakened.

### Checks and preservation

- Typecheck, ESLint and production build passed after the latest source changes.
- Full Vitest: **49 files / 126 tests passed** with default workers and **49 files / 126 tests passed** with `--maxWorkers=2`. Both optional saved-real-output inputs were configured; those tests use isolated databases and mocked authorization, not a fresh browser prediction.
- Full Python: **27 passed**, one existing Starlette/httpx deprecation warning; no Python source changed after that run.
- No migration, training, dataset download, owner database reset, staging, commit or push occurred. The existing three untracked Prisma migration directories remain required for publication review.
- Owner startup after review: `npm run start:local` from the project directory; restart the AI engine so it loads the additive preflight error codes.

## Continuation: Quick Test and Knowledge Base error classification

- [x] `src/app/api/quick-tests/[id]/route.ts`, `src/components/quick-test-model.tsx`: polling, save, sign-in and origin failures have stable codes and safe localized messages. A successful save followed by a failed refresh is reported accurately. Unexpected server diagnostics record only a category; Quick Test no longer displays arbitrary response or exception text.
- [x] `src/server/management/access.ts`, `src/app/api/knowledge/links/route.ts`, `src/app/api/projects/[id]/knowledge/route.ts`, `src/components/knowledge-manager.tsx`, `src/components/result-viewer.tsx`: project lookup, authorization, malformed requests and unexpected load/link/action failures are classified; the UI does not show raw backend errors. Validation still uses field codes. Authentication and origin checks remain in place.
- [x] `src/lib/i18n.ts`, `src/lib/i18n-knowledge.ts`, `src/lib/i18n-viewer.ts`, `src/lib/job-validation-message.ts`: added English and Arabic presentation for the new categories.
- [x] `tests/safe-workflow-errors.test.ts`, `tests/quick-test-language.test.tsx`, `tests/knowledge-success-language.test.tsx`: isolated mocked failure and rendered-language checks cover authorization, polling, save, Knowledge Base actions and withholding fictional secrets. The previous Quick Test test expected raw details; it was updated to require their absence.
- [x] `src/app/api/identifier-ocr/route.ts`, `src/app/api/identifier-association/route.ts`, `src/lib/i18n-viewer.ts`: classify invalid selections, unavailable plate crops and unexpected errors without sending exceptions to the viewer; preserve OCR engine categories and existing result-write concurrency checks.
- [x] `src/app/api/quick-tests/route.ts` and `src/components/model-registry.tsx`: classify Quick Test submission/authentication failures and use translated model import/update categories instead of arbitrary API or network text. Existing checkpoint validation and origin checks remain in force.
- [x] `src/components/advanced-training-studio.tsx`, `src/components/ai-studio.tsx`: known training/Prediction failures use translated codes and unknown failures use localized generic messages, without displaying arbitrary response or network exceptions. User-provided names and successful job labels remain unchanged.
- [x] `src/components/dataset-management.tsx`: dataset metadata, archive and revalidation errors use coded localized guidance rather than displaying arbitrary error text; existing data and validation behavior are unchanged.
- [x] `src/components/rename-model.tsx`: model rename failures now use the existing localized model codes, without raw response/network details.
- [x] `src/components/training-job-detail.tsx`, `src/components/dataset-importer.tsx`, `src/components/catalog-form.tsx`, `src/components/class-color-editor.tsx`: monitor, cancellation, import and save summaries no longer display arbitrary failure text. Field-level validation remains available; historical logs are not changed.
- The first full run after Prediction error handling changed had 130 passing and one failing test because `tests/prediction-selection-ui.test.tsx` still expected a raw English network diagnostic. Its expectation was corrected to require that the diagnostic is withheld; the full suite must be rerun.
- A subsequent full run had 130 passing and one failing test because `tests/ui-interactions.test.ts` expected an uncoded raw import message. The test now checks the safe localized fallback and preservation of the entered dataset name; final verification must follow.
- [x] Focused identifier persistence, Quick Test, Knowledge Base and rendered-language tests passed (5 files, 10 tests), before the subsequent registry and Quick Test submission changes.
- [x] Full Vitest passed 50 files / 131 tests with two workers before the subsequent Training Studio and Prediction changes; final checks below must be rerun after these changes.
- [ ] Next: rerun relevant tests, typecheck, lint, full Vitest and production build after the final source changes. Recheck authenticated browser availability without bypassing restrictions.
- Historical logs and the existing authenticated raw-log viewer are unchanged and may still contain historical raw diagnostics. Actual authenticated browser Prediction remains unverified.

### Current verification and precise follow-up

- After the final source changes, typecheck, ESLint and the production build passed. Full Vitest passed **50 files / 131 tests** with `--maxWorkers=2`, including isolated fictional failure and persistence tests and the configured saved-output fixtures. These are not an authenticated browser upload or a new inference.
- Earlier in this continuation, the Prediction and dataset-import suites each had one outdated raw-diagnostic expectation; both were corrected and the final full run passed. No test timeout or authorization check was relaxed.
- The Quick Test, Knowledge Base, OCR/association, model, training, dataset and catalog changes above are implemented. This is not an exhaustive claim that all routes are fully translated or that all error paths are classified.
- Exact further source work identified: `src/app/api/projects/[id]/route.ts` and `src/components/project-editor.tsx` still forward some project-service error messages; give expected project failures stable codes and safe localized client messages. `src/components/image-organizer.tsx` and `src/components/image-library-gallery.tsx` still display some raw failed-response details; classify their corresponding source/batch/image API failures and localize those controls. `src/components/job-history.tsx` still uses uncoded details for retry/rename failures; handle those separately while leaving its authenticated raw-log viewer unchanged. `src/components/dataset-importer.tsx` and `src/components/dataset-issue.tsx` still accept legacy issue text and dataset-relative paths; review unknown legacy diagnostics without translating owner data or showing internal filesystem paths. These are source follow-ups, independent of browser access.
- Authenticated browser Prediction, real upload/inference, and protected-page visual RTL/theme/mobile acceptance were **not** performed. No local listener was found on ports 3000, 3001 or 8000. The owner's disabled-button root cause remains unconfirmed. A previous automatic approval review rejected the isolated preview-server action as blocked by policy without further detail; no bypass was attempted.
- No Python code changed in this continuation; Python tests were not rerun. No migration, retraining, dataset download, owner-data reset, staging, commit or push occurred. The existing three untracked Prisma migration directories still require publication review.

## Current continuation checklist

- [x] `src/server/projects/service.ts`, `src/app/api/projects/[id]/route.ts`, `src/components/project-editor.tsx`: expected project failures now have stable codes and localized UI messages; unexpected exceptions use category-only diagnostics. Existing origin and authentication checks and deletion dependency protections remain in place.
- [x] `src/app/api/sources/[id]/route.ts`, `src/app/api/batches/[id]/route.ts`, `src/app/api/images/[id]/route.ts`, `src/components/image-organizer.tsx`, `src/components/image-library-gallery.tsx`: known image-management failures now return stable codes and localized feedback, including project-boundary and reference checks. Unexpected mutation failures emit category-only diagnostics.
- [x] `src/app/api/jobs/[id]/route.ts`, `src/app/api/jobs/[id]/retry/route.ts`, `src/components/job-history.tsx`: retry, rename, archive and deletion failures use codes and localized messages. Authenticated raw-log display and historical logs are unchanged.
- [x] `src/lib/dataset-issues.ts`, `src/components/dataset-issue.tsx`, `src/components/dataset-details.tsx`, `src/components/dataset-importer.tsx`: known issue codes have localized guidance; unknown legacy messages are not echoed, and only safe dataset-relative paths are displayed. Stored diagnostics and dataset files are unchanged.
- [x] `tests/management-error-codes.test.ts`, `tests/management-errors-language.test.tsx`, `tests/dataset-import-localization.test.tsx`: isolated fictional API and rendered checks cover authorization, project dependencies, failed responses, cross-project image selection, retry states, bilingual messages and safe diagnostic paths.
- [x] Final source verification: typecheck, ESLint and production build passed. Full Vitest passed **52 files / 139 tests** with `--maxWorkers=2` and the existing saved-output fixtures. Focused API/rendered/dataset tests passed **4 files / 16 tests** before the additional image-retrieval test, which passed in the final full run.
- The first lint run reported an unused compatibility argument in the dataset issue helper; it was addressed and the final lint run passed without warnings.
- The project, image-management, job-history action and legacy dataset-diagnostic paths specifically listed above are completed; no exact source path in this continuation's checklist remains open. This does not certify exhaustive translation coverage of unrelated routes or legacy user-created content.
- No authenticated browser Prediction or visual RTL acceptance was performed in this continuation. Earlier recorded mocked upload tests and saved-output fixtures are not evidence of a new real upload or inference; the disabled-button root cause remains unconfirmed.
- No database migration, owner-data change, training, staging, commit or push was performed. Historical raw logs and their authenticated viewer were not changed. The three previously identified untracked Prisma migration directories remain required for publication review.
- Existing authenticated raw-log display and historical logs must remain unchanged.
