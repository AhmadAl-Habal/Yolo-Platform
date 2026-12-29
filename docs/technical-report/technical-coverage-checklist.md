# قائمة التغطية التقنية والعلمية

[التقرير العربي](LocalVision_AI_V1_Technical_Scientific_Report_AR.pdf) · [مصدر الطباعة](LocalVision_AI_V1_Technical_Scientific_Report_AR.html) · [سجل الأدلة](source-evidence.md) · [فحص الإخراج](quality-verification.md)

**الإصدار المحلي V1، 28 ديسمبر 2026**. تعني علامة ✓ مطابقة البند بالتقرير والشيفرة أو بالدليل المشار إليه. تُقرأ درجة القبول الفعلي في الفصل 21. لا تدل العلامة على اختبار متصفح جديد.

## الفصول الأربعة والعشرون

|الفصل|الموضوع|الصفحات|نطاق التغطية|
|---|---|---|---|
| ✓ 1 | تعريف المشروع | 3–4 | المشكلة والمساهمة وحدود النسخة |
| ✓ 2 | معمارية النظام | 5–6 | الخدمات والعمليات وانتقال البيانات |
| ✓ 3 | التقنيات والإصدارات | 7–8 | ما تنفذه المنصة وما توفره المكتبات |
| ✓ 4 | أساسيات الرؤية الحاسوبية | 9–11 | البكسل والمرشحات والتعلّم |
| ✓ 5 | بنية كاشف الأجسام | 12–14 | شبكة YOLO11 ومقاييسها |
| ✓ 6 | البيانات والوسوم | 15–17 | الأرشيف والتحقق وهندسة الصندوق |
| ✓ 7 | خط التدريب | 18–22 | التهيئة والقوالب والتقدم والتسجيل |
| ✓ 8 | دوال الخسارة | 23–26 | الإسناد والانحدار والتصنيف والتوزيع |
| ✓ 9 | التقييم العلمي | 27–30 | المطابقة والتكامل ومسار القياسات |
| ✓ 10 | النتائج التجريبية | 31–37 | الجداول والمنحنيات وحدود الاستنتاج |
| ✓ 11 | التنبؤ والاستدلال | 38–40 | فك الصناديق والحفظ والعرض |
| ✓ 12 | قراءة النصوص | 41–43 | القصّ والتوافق والأدلة التجريبية |
| ✓ 13 | البيانات وقاعدة المعرفة | 44–46 | العلاقات والحقول وحفظ اللقطة |
| ✓ 14 | التخزين وإدارة النماذج | 47–48 | المسارات والثقة والحزم المحمولة |
| ✓ 15 | تصدير مجموعات البيانات | 49–50 | الوسوم المولدة ودورة التحسين |
| ✓ 16 | التنفيذ حسب الميزة | 51–54 | خريطة الصفحات والخدمات والأعطال |
| ✓ 17 | التفضيلات واللغة | 55 | نطاق الحفظ والميزات الاختيارية |
| ✓ 18 | العتاد وأنظمة التشغيل | 56–57 | الذاكرة والتحقق من بيئة التنفيذ |
| ✓ 19 | الواجهات والأمن | 58–59 | الجلسات والعقود وسلامة البيانات |
| ✓ 20 | الاختبارات وضمان الجودة | 60–61 | حدود أدلة التحقق البرمجي |
| ✓ 21 | حالة التنفيذ | 62 | ما ثبت وما ينتظر القبول |
| ✓ 22 | التطوير المستقبلي | 63–64 | تصوّر سحابي وخطة تجارب |
| ✓ 23 | التحضير للمناقشة | 65–70 | أسئلة علمية وتقنية وأجوبة قصيرة |
| ✓ 24 | الخلاصة والمراجع | 71–74 | النتائج والمعجم ودليل المصادر |

## المداخل الفعلية للمستخدم

طُوبقت ملفات الصفحات الـ21 الموجودة في `src/app` مع المسارات التالية. أسماء المكوّنات المختصرة نسبة إلى `src/components/` وامتدادها `.tsx`. يخصّص ملف `[section]` مسار الإعدادات. صفحتا التنبؤ والاختبار تفتحان مساحة مشتركة.

|المسار|صفحة المصدر والمكوّنات|صفحات التقرير|التغطية الوظيفية|
|---|---|---|---|
| ✓ `/` | `src/app/page.tsx` | 61، 51 | بدء التنقل إلى Dashboard والتحقق من الجلسة. |
| ✓ `/sign-in` | `src/app/sign-in/page.tsx` | 51، 59 | Email، Password، Sign in، اللغة والمظهر، إنشاء الحساب المحلي دون تسجيل عام. |
| ✓ `/dashboard` | `src/app/(platform)/dashboard/page.tsx`<br>`recent-activity.tsx` | 51، 56 | خمسة عدادات، النشاط الحديث، حالة الخدمات، اختصارات المشروع والبيانات والتنبؤ. |
| ✓ `/projects` | `src/app/(platform)/projects/page.tsx`<br>`project-manager.tsx` | 51 | إنشاء مشروع، معرّف تلقائي أو يدوي، البحث والفرز والتصفية وفتح البطاقة والأرشفة والاستعادة. |
| ✓ `/projects/[id]` | `src/app/(platform)/projects/[id]/page.tsx`<br>`project-editor.tsx`<br>`project-context.tsx` | 51، 45 | الخطوة المقترحة، الموارد والروابط، الاختبار، حفظ التعديل وإلغاؤه، التبعيات وحذف مشروع فارغ. |
| ✓ `/datasets` | `src/app/(platform)/datasets/page.tsx`<br>`dataset-importer.tsx`<br>`dataset-format-guide.tsx`<br>`dataset-list.tsx` | 52، 15–17 | الرفع والتحقق، دليل الصيغتين مع النسخ والتبديل، الإصدارات والبحث والترتيب. |
| ✓ `/datasets/[id]` | `src/app/(platform)/datasets/[id]/page.tsx`<br>`dataset-details.tsx`<br>`dataset-explorer.tsx`<br>`dataset-management.tsx` | 52، 16–17 | الخريطة والتقرير والإحصاءات، الأقسام والفئات، معاينة الوسوم، تعديل البيانات، إعادة التحقق، الأصل والأرشفة والروابط. |
| ✓ `/classes` | `src/app/(platform)/classes/page.tsx`<br>`class-browser.tsx`<br>`class-color-editor.tsx`<br>`catalog-form.tsx` | 51، 16 | إضافة الفئات، مرشحات المشروع، المعرّف المستقر، اللون والاسم المعروض والوصف، روابط المعرفة. |
| ✓ `/training-jobs` | `src/app/(platform)/training-jobs/page.tsx`<br>`advanced-training-studio.tsx`<br>`job-history.tsx`<br>`job-logs.tsx` | 52، 18–22 | الحقول السبعة، البنى الخمس، الأوزان، القوالب، الفحص، التاريخ، السجل المضمّن، إعادة المحاولة والنسخ والإدارة. |
| ✓ `/training-jobs/[id]` | `src/app/(platform)/training-jobs/[id]/page.tsx`<br>`training-job-detail.tsx`<br>`training-configuration.tsx`<br>`training-history.tsx`<br>`training-artifact.tsx` | 52، 22، 30 | الحالات والوقت والموارد، إلغاء واستئناف، ملخص الإعدادات، السجل المباشر، المنحنيات، CSV والروابط اللاحقة. |
| ✓ `/evaluation` | `src/app/(platform)/evaluation/page.tsx`<br>`evaluation-dashboard.tsx` | 52، 27–36 | اختيار النموذج، التحقق والاختبار، الفئات والمصفوفة، منحنيات الخسارة والتقدم، التكبير والفرز والمقارنة. |
| ✓ `/models` | `src/app/(platform)/models/page.tsx`<br>`model-registry.tsx`<br>`identifier-config-fields.tsx`<br>`quick-test-link.tsx` | 52، 48 | البطاقة والعرض المخصص، تعديل، تسجيل، استيراد حزمة، التحقق، تنزيل الأوزان، النقل، الأرشفة والحذف وإعدادات القراءة. |
| ✓ `/analysis-jobs` | `src/app/(platform)/analysis-jobs/page.tsx`<br>`prediction-page.tsx`<br>`prediction-modes.tsx`<br>`ai-studio.tsx`<br>`compute-device.tsx` | 53، 38–40 | رفع عدة صور، إضافة صور المكتبة، الجهاز والفئات، التقدم والإلغاء، السجل والفتح والحفظ التلقائي والتصدير. |
| ✓ `/quick-test` | `src/app/(platform)/quick-test/page.tsx`<br>`quick-test-model.tsx`<br>`prediction-page.tsx` | 53، 40 | اختصار النموذج، ملف مفرد، المراجعة المؤقتة، الحفظ الصريح، الإلغاء وإعادة الفتح وتصدير وسم منفرد. |
| ✓ `/results` | `src/app/(platform)/results/page.tsx`<br>`results-list.tsx`<br>`yolo-export.tsx` | 53، 49–50 | البحث، التاريخ والنموذج والفئة، الأرشيف، إعادة التسمية والحذف والاختبار وتنزيل الأرشيف. |
| ✓ `/results/[id]` | `src/app/(platform)/results/[id]/page.tsx`<br>`result-viewer.tsx`<br>`vision-studio.tsx`<br>`yolo-export.tsx` | 53، 39–43 | العرض والمرشحات والقصاصة وبيانات الصورة، OCR ومراجعة السجل، اللقطة التاريخية، صيغ التصدير. |
| ✓ `/knowledge-base` | `src/app/(platform)/knowledge-base/page.tsx`<br>`knowledge-manager.tsx` | 54، 46 | اختيار المشروع، التبويبات الخمسة، القالب، الحقول والقيود، السجلات، CSV والربط العام والخاص. |
| ✓ `/images` | `src/app/(platform)/images/page.tsx`<br>`image-library-gallery.tsx`<br>`image-organizer.tsx`<br>`catalog-form.tsx` | 53، 40 | رفع دفعة، اختيار المصدر، المرشحات، الشبكة والقائمة، المعاينة، إدارة الصور والتحديد والتنبؤ. |
| ✓ `/image-sources` | `src/app/(platform)/image-sources/page.tsx`<br>`catalog-form.tsx`<br>`image-organizer.tsx` | 53، 55 | صفحة اختيارية، إنشاء مصدر وعرض المصادر المحفوظة، إدارة صفوف المصدر في المكتبة. |
| ✓ `/settings` | `src/app/(platform)/[section]/page.tsx`<br>`optional-features.tsx`<br>`theme-toggle.tsx`<br>`language-provider.tsx` | 54–55 | اللغة والمظهر، المفاتيح الأربعة وإعداد المتصفح المحلي ورابط حالة النظام. |
| ✓ `/system-status` | `src/app/(platform)/system-status/page.tsx`<br>`storage-scan.tsx` | 54، 56–57 | الخدمات والإصدارات، الترحيلات والمهام، CPU وCUDA وOCR، القرص والاستخدام وفحص التخزين غير المدمّر. |

## حدود خادم الويب

لكل مسار هنا ملف تحت `src/app` يليه `/route.ts`. يسجل العمود الأخير أبرز الخدمات المستوردة مباشرة تحت `src/server` أو أسماء نماذج العميل عند الاستعمال المباشر. لا يكرر الجدول محقق الجلسات في كل صف. تُشرح شروط التحقق في الصفحات 58 و59، وترد المعالجات الكاملة في الشيفرة. أفعال المصادقة المفوّضة إلى المكتبة ممثلة بملف واحد.

|المسار|أفعال HTTP|خدمات أو سجلات|
|---|---|---|
| `/api/auth/[...all]` | `GET POST` | `Better Auth` |
| `/api/base-models/[id]` | `POST DELETE` | `ai/safe-base-model`، `ai/client`، `job` |
| `/api/base-models` | `GET` | `ai/safe-base-model`، `ai/client` |
| `/api/batches/[id]` | `PATCH` | `imageBatch` |
| `/api/classes/[id]` | `PATCH` | `objectClass` |
| `/api/dataset-files/[id]` | `GET` | `datasets/explorer`، `datasetVersion` |
| `/api/dataset-groups/[id]` | `PATCH` | `dataset` |
| `/api/datasets/[id]/archive` | `GET` | `storage/service`، `datasetVersion` |
| `/api/datasets/[id]/explorer` | `GET` | `datasets/explorer`، `datasetVersion`، `objectClass` |
| `/api/datasets/[id]` | `GET PATCH DELETE` | `ai/client`، `datasets/explorer`، `datasetVersion`، `job`، `modelRecord` |
| `/api/engine/status` | `GET` | `ai/client` |
| `/api/identifier-association` | `POST` | `job` |
| `/api/identifier-ocr` | `POST` | `ai/client`، `job`، `libraryImage` |
| `/api/images/[id]` | `GET PATCH DELETE` | `storage/service`، `imageBatch`، `imageSource`، `job`، `libraryImage` |
| `/api/jobs/[id]/annotated/[name]` | `GET` | `storage/service`، `job` |
| `/api/jobs/[id]/logs` | `GET` | `storage/service`، `job` |
| `/api/jobs/[id]/monitor` | `GET` | `models/quick-test`، `storage/service`، `evaluation/raw-metrics`، `job` |
| `/api/jobs/[id]/retry` | `POST` | `jobs/display-name`، `job` |
| `/api/jobs/[id]` | `GET POST PATCH DELETE` | `ai/client`، `ai/public-job-error`، `ai/sync`، `jobs/display-name`، `job`، `modelRecord` |
| `/api/jobs/[id]/yolo` | `GET` | `exports/yolo` |
| `/api/jobs` | `GET POST` | `ai/client`، `ai/safe-preflight`، `training/prepare`، `ai/public-job-error`، `job`، `libraryImage`، `modelRecord`، `project` |
| `/api/knowledge/links` | `POST` | `knowledge/review`، `knowledge/linking`، `quick-test`، `job`، `knowledgeEntry` |
| `/api/models/[id]/identifier-config` | `GET PUT` | `identifier-config`، `modelRecord` |
| `/api/models/[id]/metrics` | `GET` | `evaluation/raw-metrics`، `modelRecord` |
| `/api/models/[id]/package` | `GET` | `models/portable-package` |
| `/api/models/[id]/plots/[name]` | `GET` | `modelRecord` |
| `/api/models/[id]` | `PATCH DELETE` | `job`، `modelRecord` |
| `/api/models/[id]/validate` | `POST` | `ai/client`، `models/validate-checkpoint`، `modelRecord`، `user` |
| `/api/models/[id]/weights` | `GET` | `storage/service`، `modelRecord` |
| `/api/models/packages` | `POST` | `models/portable-package` |
| `/api/projects/[id]/catalog` | `GET POST` | `storage/service`، `quick-test`، `imageBatch`، `imageSource`، `job`، `knowledgeField`، `libraryImage`، `modelRecord`، `objectClass`، `project` |
| `/api/projects/[id]/datasets/import` | `POST` | `datasets/service`، `project` |
| `/api/projects/[id]/knowledge` | `GET POST` | `knowledge/vehicle-template`، `classKnowledgeAssociation`، `knowledgeDetectionLink`، `knowledgeEntry`، `knowledgeField`، `objectClass`، `project` |
| `/api/projects/[id]` | `GET PATCH DELETE` | `projects/service`، `activity`، `project` |
| `/api/projects` | `GET POST` | `projects/service`، `project` |
| `/api/quick-tests/[id]` | `GET PATCH` | `knowledge/review`، `ai/public-job-error`، `ai/sync`، `quick-test`، `job`، `knowledgeEntry`، `libraryImage`، `objectClass` |
| `/api/quick-tests` | `POST` | `ai/client`، `models/readiness`، `storage/service`، `quick-test`، `job`، `libraryImage`، `modelRecord` |
| `/api/sources/[id]` | `PATCH` | `imageSource` |
| `/api/storage/diagnostics` | `GET` | `storage/diagnostics` |
| `/api/training/preflight` | `POST` | `ai/safe-preflight`، `ai/client`، `training/prepare` |

## عقود خدمة المحرك

المسارات الـ18 المصرّح بها في `ai/src/localvision_ai/api.py` تستخدم اعتماد الخدمة، ويعمل التنفيذ الطويل في `api_worker.py`. لا تشمل القائمة الصفحات التلقائية لإطار FastAPI.

|الفعل|المسار|الدالة|
|---|---|---|
|POST|`/identifier/ocr`|`identifier_ocr`|
|GET|`/health`|`health`|
|GET|`/hardware`|`hardware`|
|GET|`/system`|`system_info`|
|POST|`/datasets/validate`|`validate_dataset`|
|POST|`/models/validate`|`validate_model`|
|GET|`/base-models`|`list_base_models`|
|POST|`/base-models/{model_id}/install`|`install_base_model`|
|POST|`/base-models/{model_id}/cancel`|`cancel_base_model`|
|DELETE|`/base-models/{model_id}`|`remove_base_model`|
|POST|`/training/preflight`|`preflight`|
|POST|`/training/jobs`|`training_job`|
|POST|`/inference/jobs`|`inference_job`|
|GET|`/jobs/{job_id}`|`job_status`|
|GET|`/jobs/{job_id}/results`|`job_results`|
|GET|`/jobs/{job_id}/logs`|`job_logs`|
|POST|`/jobs/{job_id}/cancel`|`cancel_job`|
|GET|`/artifacts/{area}/{key:path}`|`artifact_metadata`|

## العناصر البصرية

|الرسوم|الموضوع|الصفحات|
|---|---|---|
|1–4|المعمارية والمرشح والتحديث والرأس متعدد المستويات|5، 10–12|
|5–7|شجرة الملفات والتحويل والتدريب|15–16، 18|
|8–9|التقاطع والاتحاد والإصابات والفائت|27–28|
|10–14|منحنيات تحقق وخسائر معاد رسمها من CSV الفعلي|35–36|
|15–16|تسلسل الطلب والقراءة من القصاصة|38، 41|
|17–19|العلاقات ومراجع المشروع وخريطة التخزين|44–45، 47|
|20–21|إعادة التصدير ومقارنة المحلي بالتصور السحابي|49، 63|

## ما لم يُحسم تجريبياً

- لا توجد في هذه العينة مقارنة محلية بين الأحجام الخمسة على صور مشتركة. تغطي سجلات التدريب المكتملة حجم Nano فقط.
- لم يثبت تعميم قراءة اللوحات آلياً أو تحديد مالك حقيقي. يخص السجل الوارد في العرض مثالاً خيالياً.
- تظل مراجعة الواجهة الحالية بعد دخول جديد والتجربة المادية على Pop!_OS خارج نطاق التحقق الوثائقي.
- لا يشير وصف البنية السحابية إلى نشر قائم أو حصة مجانية مضمونة.
