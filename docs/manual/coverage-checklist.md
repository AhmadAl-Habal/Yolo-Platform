# قائمة تغطية دليل استخدام منصة LocalVision AI

**V1 — Local Edition** · [الدليل بصيغة PDF](LocalVision_AI_V1_User_Manual_AR.pdf) · [المصدر القابل للتحرير](LocalVision_AI_V1_User_Manual_AR.html) · [فحص الجودة](quality-verification.md)

## الصفحات والإجراءات

طُوبقت 21 صفحة من أصل 21 مع ملفات المصدر الحالية، وفُتحت المسارات في متصفح فعلي. تشمل الزيارة مسار التحويل والدخول والصفحات المحمية باستخدام حساب عرض منفصل. يفصل عمود الفحص بين الزيارة والفعل المختبَر. تغطي الصفحات 81–86 **54 صفاً لأزرار وإجراءات مجمّعة**، وقد يضم الصف أكثر من زر. لا تعني الزيارة تجربة كل إجراء إداري.

أرقام الصفحات تشمل الغلاف. تظهر ملفات الصفحات بمساراتها من جذر المشروع، وأسماء المكوّنات المختصرة نسبة إلى `src/components/`. يمثّل `[id]` معرّف العنصر المفتوح. يقبل ملف `[section]/page.tsx` القسم `settings` فقط.

| المسار | الصفحة أو الوضع | الفصل | صفحات الشرح | صفحات الملحق | الإجراءات المشروحة | الصفحة وأبرز المكوّنات | اللقطات | ما فُحص في المتصفح أو الخدمة |
|---|---|---|---|---|---|---|---|---|
| ✓ `/` | الدخول | 2، 3 | 7–8، 17 | 81 | بدء التنقل إلى Dashboard والتحقق من الجلسة. | `src/app/page.tsx` | — | تحويل فعلي إلى لوحة المعلومات ثم إلى الدخول بعد الخروج |
| ✓ `/sign-in` | Sign in | 2، 3 | 7–8، 17 | 81 | Email، Password، Sign in، اللغة والمظهر، إنشاء الحساب المحلي دون تسجيل عام. | `src/app/sign-in/page.tsx` | 01 | اختيار العربية ثم دخول بحساب عرض جديد |
| ✓ `/dashboard` | Dashboard | 4 | 18–19 | 81 | خمسة عدادات، النشاط الحديث، حالة الخدمات، اختصارات المشروع والبيانات والتنبؤ. | `src/app/(platform)/dashboard/page.tsx`<br>`recent-activity.tsx` | 02 | بطاقات الموارد والاتصال |
| ✓ `/projects` | Projects | 5 | 20، 22 | 81 | إنشاء مشروع، معرّف تلقائي أو يدوي، البحث والفرز والتصفية وفتح البطاقة والأرشفة والاستعادة. | `src/app/(platform)/projects/page.tsx`<br>`project-manager.tsx` | 03 | القائمة وبطاقات المشروع |
| ✓ `/projects/[id]` | Project Details | 5 | 21–22 | 81 | الخطوة المقترحة، الموارد والروابط، الاختبار، حفظ التعديل وإلغاؤه، التبعيات وحذف مشروع فارغ. | `src/app/(platform)/projects/[id]/page.tsx`<br>`project-editor.tsx`<br>`project-context.tsx` | 04 | الخطوة التالية والروابط السياقية |
| ✓ `/datasets` | Datasets | 6 | 23–26 | 82 | الرفع والتحقق، دليل الصيغتين مع النسخ والتبديل، الإصدارات والبحث والترتيب. | `src/app/(platform)/datasets/page.tsx`<br>`dataset-importer.tsx`<br>`dataset-format-guide.tsx`<br>`dataset-list.tsx` | 05–06 | نموذج الاستيراد والتبديل بين الصيغتين |
| ✓ `/datasets/[id]` | Dataset Details | 6، 7، 13 | 25، 27–28، 54–55 | 82 | الخريطة والتقرير والإحصاءات، الأقسام والفئات، معاينة الوسوم، تعديل البيانات، إعادة التحقق، الأصل والأرشفة والروابط. | `src/app/(platform)/datasets/[id]/page.tsx`<br>`dataset-details.tsx`<br>`dataset-explorer.tsx`<br>`dataset-management.tsx` | 07 | مستكشف معدات الوقاية والمصغرات |
| ✓ `/classes` | Classes | 7 | 29–30 | 82 | إضافة الفئات، مرشحات المشروع، المعرّف المستقر، اللون والاسم المعروض والوصف، روابط المعرفة. | `src/app/(platform)/classes/page.tsx`<br>`class-browser.tsx`<br>`class-color-editor.tsx`<br>`catalog-form.tsx` | 08 | اختيار مشروع ومراجعة اللون |
| ✓ `/training-jobs` | Training Jobs | 8، 9 | 31–39 | 82–83 | الحقول السبعة، البنى الخمس، الأوزان، القوالب، الفحص، التاريخ، السجل المضمّن، إعادة المحاولة والنسخ والإدارة. | `src/app/(platform)/training-jobs/page.tsx`<br>`advanced-training-studio.tsx`<br>`job-history.tsx`<br>`job-logs.tsx` | 09–12 | إدخال اسم وفتح البنى وسجل العامل المضمّن |
| ✓ `/training-jobs/[id]` | Training Details | 9، 10 | 37–41، 44 | 83 | الحالات والوقت والموارد، إلغاء واستئناف، ملخص الإعدادات، السجل المباشر، المنحنيات، CSV والروابط اللاحقة. | `src/app/(platform)/training-jobs/[id]/page.tsx`<br>`training-job-detail.tsx`<br>`training-configuration.tsx`<br>`training-history.tsx`<br>`training-artifact.tsx` | 12 | تفاصيل تجربة منقولة وتنزيل الملف الأصلي |
| ✓ `/evaluation` | Evaluation | 10 | 40–44 | 83 | اختيار النموذج، التحقق والاختبار، الفئات والمصفوفة، منحنيات الخسارة والتقدم، التكبير والفرز والمقارنة. | `src/app/(platform)/evaluation/page.tsx`<br>`evaluation-dashboard.tsx` | 13–14 | التحقق والاختبار وتغيير الدورة والتكبير |
| ✓ `/models` | Model Registry | 11، 14 | 45–47، 57 | 83، 85 | البطاقة والعرض المخصص، تعديل، تسجيل، استيراد حزمة، التحقق، تنزيل الأوزان، النقل، الأرشفة والحذف وإعدادات القراءة. | `src/app/(platform)/models/page.tsx`<br>`model-registry.tsx`<br>`identifier-config-fields.tsx`<br>`quick-test-link.tsx` | 15 | فتح الإدارة والتصدير دون نقل الأوزان |
| ✓ `/analysis-jobs` | Prediction Job | 12، 15 | 48–51، 60–63 | 84 | رفع عدة صور، إضافة صور المكتبة، الجهاز والفئات، التقدم والإلغاء، السجل والفتح والحفظ التلقائي والتصدير. | `src/app/(platform)/analysis-jobs/page.tsx`<br>`prediction-page.tsx`<br>`prediction-modes.tsx`<br>`ai-studio.tsx`<br>`compute-device.tsx` | 16–17 | ملفان جديدان واختيار واحد من المكتبة والرجوع والتقدّم |
| ✓ `/quick-test` | Quick Test | 12–15 | 48–63 | 84 | اختصار النموذج، ملف مفرد، المراجعة المؤقتة، الحفظ الصريح، الإلغاء وإعادة الفتح وتصدير وسم منفرد. | `src/app/(platform)/quick-test/page.tsx`<br>`quick-test-model.tsx`<br>`prediction-page.tsx` | 18–19 | رفع صورة وتشغيل فعلي وحفظ نتيجة ومراجعة تبديل الوضع |
| ✓ `/results` | Results | 15 | 60–63 | 84 | البحث، التاريخ والنموذج والفئة، الأرشيف، إعادة التسمية والحذف والاختبار وتنزيل الأرشيف. | `src/app/(platform)/results/page.tsx`<br>`results-list.tsx`<br>`yolo-export.tsx` | 24 | عرض قائمة الدفعات والاختبارات المحفوظة |
| ✓ `/results/[id]` | Result Details | 13–15، 17 | 54–63، 69–70 | 84–85 | العرض والمرشحات والقصاصة وبيانات الصورة، OCR ومراجعة السجل، اللقطة التاريخية، صيغ التصدير. | `src/app/(platform)/results/[id]/page.tsx`<br>`result-viewer.tsx`<br>`vision-studio.tsx`<br>`yolo-export.tsx` | 20–27، 31 | العارض والقصاصة والقراءة والتصديرات والبحث اليدوي |
| ✓ `/knowledge-base` | Knowledge Base | 17 | 66–70 | 85 | اختيار المشروع، التبويبات الخمسة، القالب، الحقول والقيود، السجلات، CSV والربط العام والخاص. | `src/app/(platform)/knowledge-base/page.tsx`<br>`knowledge-manager.tsx` | 30–31 | قالب وسجل خياليان عبر الواجهة البرمجية، مراجعة السجل عبر المتصفح |
| ✓ `/images` | Image Library | 18 | 71–74 | 86 | رفع دفعة، اختيار المصدر، المرشحات، الشبكة والقائمة، المعاينة، إدارة الصور والتحديد والتنبؤ. | `src/app/(platform)/images/page.tsx`<br>`image-library-gallery.tsx`<br>`image-organizer.tsx`<br>`catalog-form.tsx` | 32 | مرشح مشروع يعرض أربع صور من أصل خمس وقت الالتقاط |
| ✓ `/image-sources` | Image Sources | 18 | 73–74 | 86 | صفحة اختيارية، إنشاء مصدر وعرض المصادر المحفوظة، إدارة صفوف المصدر في المكتبة. | `src/app/(platform)/image-sources/page.tsx`<br>`catalog-form.tsx`<br>`image-organizer.tsx` | 33 | نموذج المصدر والمصدر التجريبي المحفوظ |
| ✓ `/settings` | Settings | 16 | 64–65 | 86 | اللغة والمظهر، المفاتيح الأربعة وإعداد المتصفح المحلي ورابط حالة النظام. | `src/app/(platform)/[section]/page.tsx`<br>`optional-features.tsx`<br>`theme-toggle.tsx`<br>`language-provider.tsx` | 28–29 | فحص المفاتيح قبل تفعيلها وبعده |
| ✓ `/system-status` | System Status | 19 | 75–78 | 86 | الخدمات والإصدارات، الترحيلات والمهام، CPU وCUDA وOCR، القرص والاستخدام وفحص التخزين غير المدمّر. | `src/app/(platform)/system-status/page.tsx`<br>`storage-scan.tsx` | 34–35 | فتح إصدارات البرامج ومراجعة المعالج والقارئ |

## الموضوعات المشتركة

- [x] **المقدمة**، ص 3. الفرق بين الوسم والكشف والتدريب والتقييم وقراءة النص ومطابقة السجل.
- [x] **التجهيز والتشغيل**، ص 4–16. التثبيت الجديد وفتح نسخة موجودة على Windows وPop!_OS، واختيار بيئة المحرك وفحص CUDA وOCR. التحديث والنسخ والترحيلات في ص 13–15، والنقل الخاص في ص 16 و47 و67.
- [x] **التنقل**، ص 17. المخطط العام ومسار إعادة استخدام نموذج جاهز وخيارات الحساب واللغة والمظهر.
- [x] **الأدوات المشروطة**، ص 33–39 و45–47 و64–76. توافر الأوزان واستئناف مهمة مؤهّلة وثقة النموذج وتفضيلات الواجهة التي يبدأ كل منها معطلاً.
- [x] **العارض المشترك**، ص 27–28 و54–59. فحص الحقيقة المرجعية ومخرجات الكشف والقصاصات والقراءة، مع توضيح حدود التحرير.
- [x] **المثال الجامعي**، ص 79–80. مسار عملي في جزأين يربط المشروع والتدريب والاختبار والتنبؤ والتصدير ومراجعة سجل خيالي.
- [x] **مرجع الأزرار**، ص 81–86. أسماء الأوامر الإنجليزية ومواقعها وشروط ظهورها وأثر استخدامها.

## مراجع السلوك والقيم المعروضة

تحدّد المكوّنات أعلاه ما يراه المستخدم. استُخدمت المراجع التالية لتدقيق القيود والقيم الافتراضية والنتائج والعمليات التي تتجاوز صفحة واحدة.

| موضوع المراجعة | الفصل | الملفات من جذر المشروع |
|---|---|---|
| التثبيت المحلي وملفات CPU وCUDA والتحقق من الجهاز وحساب المسؤول | 2، 19 | `docs/installation.md`<br>`.env.example`<br>`package.json`<br>`scripts/start-local.mjs`<br>`scripts/create-admin.ts`<br>`ai/install-profile.py` |
| خريطة التنقل وأسماء الأوامر واللغة والميزات الاختيارية الأربع | 3، 16 | `src/components/app-shell.tsx`<br>`src/components/optional-features.tsx`<br>`src/lib/i18n.ts`<br>`src/lib/i18n-viewer.ts`<br>`src/lib/i18n-knowledge.ts` |
| الأرشيف والمجلدات وقواعد Roboflow ومسارات الأقسام ومعاينة الوسوم | 6، 7 | `src/lib/dataset-guide.ts`<br>`src/server/datasets/yolo.ts`<br>`src/server/datasets/service.ts`<br>`src/server/datasets/explorer.ts`<br>`ai/src/localvision_ai/datasets.py` |
| القوالب واختيار الجهاز والتحقق قبل التدريب | 8، 9 | `src/lib/training-presets.ts`<br>`src/server/training/prepare.ts` |
| مقاييس تجربتي Santu وEsmeralda والفصل بين مجموعتي الاختبار | 10 | `docs/reports/vehicle-plate-dataset-comparison.md` |
| التحقق من مصدر النموذج والجاهزية وبنية الحزمة المحمولة | 11 | `src/server/models/readiness.ts`<br>`src/server/models/portable-package.ts`<br>`src/server/models/validate-checkpoint.ts` |
| قيم الاستدلال الداخلية، اختيار النموذج وصلاحية الاختبار المؤقت | 12 | `src/lib/inference-defaults.ts`<br>`src/lib/model-prediction.ts`<br>`src/server/quick-test-cleanup.ts` |
| أدوات العرض وقراءة القصاصة وإعادة المحاولة | 13، 14 | `src/components/vision-studio.tsx`<br>`ai/src/localvision_ai/identifier.py` |
| محتويات ZIP وتقسيم الصور وحدود تصدير الصورة المفردة | 15 | `src/app/api/jobs/[id]/yolo/route.ts`<br>`src/server/exports/yolo.ts`<br>`src/lib/yolo-export.ts` |
| الحقول والمطابقة داخل المشروع واللقطة التاريخية | 17 | `src/lib/knowledge.ts`<br>`src/server/knowledge/linking.ts`<br>`src/app/api/projects/[id]/knowledge/route.ts` |
| مراجعة تغييرات V1 وخيارات العرض والتصحيحات الأخيرة | 3–20 | `docs/reports/v1-final-ui-ux-polish.md`<br>`docs/reports/v1-final-owner-corrections.md`<br>`docs/reports/v1-owner-review.md`<br>`docs/reports/v1-optional-knowledge-release.md` |
| التحديث ونسخة القاعدة وفحص البطاقة | 2 | `scripts/backup-db.ts`، `scripts/engine-python.mjs`، `ai/verify-cuda.py`، `ai/src/localvision_ai/hardware.py` |
| حفظ المراجعة وصيغ التصدير الثانوية | 12–15 | `src/components/ai-studio.tsx`، `src/components/quick-test-model.tsx`، `src/components/result-viewer.tsx`، `src/components/training-history.tsx` |

## دليل اللقطات

المصدر هو جلسة محلية منفصلة في Chrome عبر Playwright بالمظهر الفاتح واللغة العربية. اقتصّ كل مشهد من واجهة التطبيق نفسها. حُجب سطر ناتج OCR في اللقطة 23 لحماية الخصوصية. جاءت صور معدات الوقاية من مجموعة Construction PPE التجريبية. استُخدمت عينة محجوزة من Santu لقراءة اللوحة دون نشر صورة المركبة أو نصها. حُفظت معرفات الصور والمعلومات الخاصة خارج وثائق التسليم.

| الرقم | صفحة الدليل | الأصل المستخدم في HTML | موضع الشرح |
|---|---|---|---|
| 01 | 8 | [sign-in.png](assets/screenshots/sign-in.png) | أدخل البريد وكلمة المرور اللذين استُخدما عند إنشاء الحساب المحلي، ثم اختر تسجيل الدخول. |
| 02 | 19 | [dashboard.png](assets/screenshots/dashboard.png) | على شاشة بعرض متوسط افتح القائمة من أعلى اليمين. يعرض صف البطاقات إجمالي الموارد، وتوضح حالة النظام اتصال الخدمات. |
| 03 | 22 | [projects.png](assets/screenshots/projects.png) | في قائمة المشاريع يمكنك فتح البطاقة أو رابط فتح المشروع. هنا مشروع معدات الوقاية ومشروع مقارنة المركبات. |
| 04 | 22 | [project-details.png](assets/screenshots/project-details.png) | بعد فتح مشروع المركبات يظهر اسمه وحالته والخطوة المقترحة. يفتح الزر الأزرق قائمة البيانات المرتبطة به في هذا المثال. |
| 05 | 26 | [dataset-import.png](assets/screenshots/dataset-import.png) | اختر المشروع واسم المجموعة ثم أضف ملفاً واحداً من نوع ZIP. لم يُرسل الأرشيف بعد. |
| 06 | 26 | [dataset-guide.png](assets/screenshots/dataset-guide.png) | وضع Roboflow يعرض مسارات تبدأ بـ ../ ومثالاً للقسم الاختياري. قارن الشجرة بمحتوى ملفك. |
| 07 | 28 | [dataset-explorer.png](assets/screenshots/dataset-explorer.png) | عينة من مجموعة معدات الوقاية. يظهر قسم التدريب محدداً، مع شريط المصغرات وأدوات التقريب والوسوم المرجعية فوق الصورة. |
| 08 | 30 | [classes.png](assets/screenshots/classes.png) | اختر مشروع معدات الوقاية من المرشح. يخص مربع اللون الفئة Person، ويتيح الصف تعديل تسمية العرض والوصف. |
| 09 | 32 | [training.png](assets/screenshots/training.png) | تجربة جديدة في مشروع المركبات. يظهر اسم التجربة والبنية والقالب وعدد الدورات والجهاز في نموذج واحد. لم يبدأ تدريب عند التقاط الصورة. |
| 10 | 34 | [architectures.png](assets/screenshots/architectures.png) | بعد توسيع البنى المتاحة تظهر البنى الخمس. تحمل بطاقتا Nano وSmall حالة مثبّتة هنا، وتظهر أزرار التثبيت في البطاقات الأخرى. |
| 11 | 39 | [training-history.png](assets/screenshots/training-history.png) | من بطاقة السجل افتح التفاصيل أو وسّع السجلات في مكانها. تعرض البطاقة تجربة Esmeralda مكتملة. |
| 12 | 39 | [training-details.png](assets/screenshots/training-details.png) | صفحة تفاصيل تجربة Santu المستوردة. يظهر الهدف والمنجز والجهاز والمدة وإجراءات النموذج المتاحة. |
| 13 | 43 | [evaluation.png](assets/screenshots/evaluation.png) | بطاقات نموذج Santu. المجموعة العليا للتحقق والسفلى للاختبار المستقل. تعرض الواجهة نسباً مئوية مقرّبة. |
| 14 | 44 | [chart.png](assets/screenshots/chart.png) | تكبير منحنى mAP في تجربة Santu. يعرض المؤشر الدورة 20. إذا التفّت أرقام المحور، فاقرأ القيم الدقيقة تحت الشريط. |
| 15 | 46 | [model-registry.png](assets/screenshots/model-registry.png) | بطاقة Esmeralda مع توسيع الإدارة والتصدير. قارن حالة التحقق والجاهزية بأسماء الفئات قبل اختيار الإجراء. |
| 16 | 49 | [prediction-job.png](assets/screenshots/prediction-job.png) | مهمة التنبؤ هي الوضع النشط. تبقى إشارة النتيجة غير المحفوظة على بطاقة الاختبار السريع، وتظهر عناصر الاختيار المشتركة أسفل البطاقتين. |
| 17 | 51 | [pending-images.png](assets/screenshots/pending-images.png) | في أعلى اللقطة ملفان جديدان وتحتهما صورة واحدة محددة في المكتبة. لم يحدد التطبيق بقية صور المكتبة تلقائياً. |
| 18 | 53 | [quick-test.png](assets/screenshots/quick-test.png) | اختر الاختبار السريع وأضف صورة واحدة. راجع المعاينة والفئات ثم اضغط تشغيل الاختبار السريع. |
| 19 | 53 | [save-quick.png](assets/screenshots/save-quick.png) | بعد نجاح اختبار يصبح زر حفظ في النتائج متاحاً. تكتمل المعالجة قبل حفظ النتيجة. |
| 20 | 56 | [viewer.png](assets/screenshots/viewer.png) | نتيجة محفوظة لصور معدات الوقاية. اختر المصغرات للتنقل ثم حدّد مربعاً أو صفاً من قائمة الكشوف. |
| 21 | 56 | [inspector.png](assets/screenshots/inspector.png) | قصاصة العنصر المحدد من فئة Person وبجوارها درجة ثقة الكشف. لا تمثل هذه الدرجة التحقق من الهوية. |
| 22 | 59 | [ocr-options.png](assets/screenshots/ocr-options.png) | في نموذج Santu اختيرت license-plate للوحات وvehicle للمركبات. احفظ إعداد النموذج إذا أردت استخدامها مجدداً. |
| 23 | 59 | [standalone-ocr.png](assets/screenshots/standalone-ocr.png) | لوحة القراءة المستقلة بعد كشف فعلي. حُجب سطر النص في اللقطة للخصوصية، وبقيت درجة القراءة واسم القارئ وزر الإعادة واضحة. |
| 24 | 61 | [results.png](assets/screenshots/results.png) | في القائمة اختبار سريع حُفظ صراحةً ومهمة تنبؤ حُفظت تلقائياً. يفتح اسم البطاقة أو زر عرض النتائج العارض. |
| 25 | 61 | [other-formats.png](assets/screenshots/other-formats.png) | زر تصدير مجموعة YOLO ظاهر مباشرة. بعد توسيع صيغ أخرى تظهر أدوات التنزيل التقني المتاحة لهذه النتيجة. |
| 26 | 63 | [yolo-split.png](assets/screenshots/yolo-split.png) | دفعة من أربع صور بعد تفعيل قسم اختبار مستقل، بتوزيع 2 / 1 / 1. |
| 27 | 63 | [yolo-single.png](assets/screenshots/yolo-single.png) | اختبار سريع لصورة واحدة. يظهر تنبيه غياب قسم التحقق بدلاً من خيار الاختبار. |
| 28 | 65 | [features-off.png](assets/screenshots/features-off.png) | الوضع الابتدائي لمتصفح جديد. تختفي أدوات الربط والتشخيص والملفات الأصلية ومصادر الصور. |
| 29 | 65 | [features-on.png](assets/screenshots/features-on.png) | هنا فُعّلت الخيارات الأربعة في متصفح العرض. يمكن تفعيل كل خيار على حدة والعودة إليه لاحقاً. |
| 30 | 68 | [knowledge.png](assets/screenshots/knowledge.png) | يعرض تبويب السجلات مشروع المركبات وحقول القالب ومعرّف العرض LV 2048. جميع بيانات هذا السجل خيالية. |
| 31 | 70 | [lookup.png](assets/screenshots/lookup.png) | أُدخل المعرّف الخيالي LV 2048 يدوياً في النتيجة المحفوظة. أعاد البحث سجل مركبة العرض الأولى وظهر زر تأكيد ربط السجل. |
| 32 | 72 | [library.png](assets/screenshots/library.png) | بعد اختيار مشروع معدات الوقاية تظهر صور العرض الخاصة به. استخدم مربعات الاختيار على البطاقات وحدد الصور التي تريد معالجتها فقط. |
| 33 | 74 | [sources.png](assets/screenshots/sources.png) | بعد تفعيل الميزة يظهر نموذج إنشاء المصدر وقائمة المصادر المحفوظة. يظهر مصدر مختبر السلامة في أسفل المثال. |
| 34 | 76 | [system-engine.png](assets/screenshots/system-engine.png) | بعد فتح إصدارات البرامج تظهر بيئة المحرك الفعلية. |
| 35 | 76 | [system-hardware.png](assets/screenshots/system-hardware.png) | تظهر حالة المعالج والبطاقة وذاكرتها والقارئ المفعّل في جلسة العرض. |

## حدود القبول

- شُغّلت مهمة تحليل حقيقية بأربع صور عبر الواجهة البرمجية. فُحصت حالتا اختيار الصور ومراجعة النتيجة في المتصفح، ونُفذ اختبار سريع وحفظه فعلياً. لا يُنسب تشغيل الأربع إلى لقطة الملفين والصورة الموجودة في المكتبة.
- تظهر حالة التثبيت من الجهاز الحالي. لم تُجرَ عملية تنزيل أو إزالة أوزان أو تدريب أو ترحيل فعلي لاختبار الدليل.
- مصدر جدول ص 42 هو تقارير التقييم الأصلية على مجموعتين مستقلتين. يخضع OCR لتحقق منفصل. توضح ص 70 نتيجة استعلام يدوي بسجل خيالي قبل تأكيد الربط.
- يمكن أن تلتف تدريجات الرسم في الواجهة الحالية. تعرض ص 44 الرسم المكبّر وقيم الدورة النصية، دون تعديل التطبيق.
