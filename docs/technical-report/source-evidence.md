# سجل الأدلة التقنية والعلمية

[التقرير، الطبعة المحلية V1](LocalVision_AI_V1_Technical_Scientific_Report_AR.pdf) · [التغطية](technical-coverage-checklist.md) · [التحقق](quality-verification.md)

تاريخ فحص نسخة العمل 28 ديسمبر 2026. كان رأس المستودع `d94e9dc` وتضم مساحة العمل تغييرات إضافية، لذلك أُدرجت بادئات بصمات الملفات المقروءة. لا تُرفع التجارب أو الأوزان أو قاعدة البيانات مع هذا السجل. الأرقام المرجعية للمصدر هي أرقام الأسطر في نسخة الفحص. تقابل علامات L تنفيذ المنصة، وE الأدلة التجريبية وتقارير القبول، وU وT وO شيفرة مكتبات أو وثائقها، وP أبحاثاً علمية. الأمثلة الحسابية والرسوم التخطيطية تعليمية إلا حيث يرد اسم تجربة أو حملة تحقق. لا تمثل مقترحات الفصل 22 قياسات.

## E01 · أصول القياس

يحدد الجدول مسار كل تجربة نسبة إلى `storage/files/runs/`. راجع `run.json` للحالة والتكوين والمدة وعدادات الصور والوسوم، و`manifest.json` لترتيب الفئات وبصمة `weights/best.pt`. الأرقام الموجزة في الصفحتين 32 و33 مأخوذة من `evaluation-val/evaluation.json` و`evaluation-test/evaluation.json` بالتتابع. تشير بصمات المطابقة المختصرة إلى SHA-256. لا تستخدم البادئات المختصرة وحدها لتوثيق وزن عند استيراده.

|رمز|حافظة التشغيل|المنشأ|البايتات|بداية بصمة أفضل وزن|
|---|---|---|---:|---|
|S50|`vehicle-santu-20261224T104413Z`|تجربة مكتملة مستوردة|5498705|`5d7119dc67`|
|E50|`vehicle-esmeralda-20261224T105805Z`|تجربة مكتملة مستوردة|5485905|`1b7b680bba`|
|P50|`yolo11n-20261220T010343Z-a5f66c2a`|تجربة مكتملة مستوردة|5478737|`b3647b1ac3`|
|P05|`job-cmxwmvhcg0001w1vwlfjbdvp2`|مسار وظائف التطبيق|5473041|`5b2fc092b4`|
|F03|`job-cmxx9ajm60001w1yg7jqdtdeo`|مسار وظائف التطبيق|5492945|`dc09e0f2d0`|
|F20|`job-cmxx9j59b0005w1yg0p1rlsfe`|مسار وظائف التطبيق|5495121|`eba8bef8cc`|
|K01|`advanced-studio-smoke-20261222`|تجربة مستقلة|5451665|`ce4a08abae`|
|V20|`job-cmy5taydz001ww1f8s3wrih5l`|مسار وظائف التطبيق|5576465|`8e7a9ec162`|
|Q01|`job-cmy5lzswi0015w1h8gni0k24k`|مسار وظائف التطبيق|5450705|`51bdec4535`|
|Q02|`job-cmy5nthjs0001w1ywm29j4085`|متابعة مهمة منقطعة|5451217|`e3a6bf201e`|
|Q03|`job-cmy5nzi2g0001w1886hre17u3`|مسار وظائف التطبيق|5450577|`15cd782c2e`|
|Q04|`job-cmy5nzv4w0001w1fgyo3t5ect`|مسار وظائف التطبيق|5450769|`18aa22cfc3`|
|Q05|`job-cmy5o0f3e0001w16c6bvsb2vq`|متابعة مهمة منقطعة|5451217|`d067e194f7`|
|Q06|`job-cmy5uu45e0001w1asehyp1bnl`|مسار وظائف التطبيق|5484497|`5f52f5ccb5`|

**معرّفات التجارب في هذا التقرير**. يرمز S50 إلى Santu وE50 إلى Esmeralda، وP إلى Construction PPE وF إلى فئات التفاح والموز والبرتقال وK إلى الرافعات. يضم V20 فئتي اللوحة والمركبة و350 صورة. يختلف عن S50 في عدد الدورات وحجم الصورة وسياسة التدريب. تجارب Q للمسار الصغير المكوّن من 16 و6 و5 صور. تسميات التقرير لا تغيّر أسماء السجلات.

|رمز|بصمة التشغيل|بصمة CSV|بصمة التحقق|بصمة الاختبار|الدفعة والعمال|AMP|التهيئة المسجّلة|الوسوم بالتسلسل تدريب ثم تحقق ثم اختبار|
|---|---|---|---|---|---|---|---|
|S50|`c07875635cfb`|`3897c510d5d1`|`9f471601714c`|`50beb7c1c514`|4 / 2|نعم|pretrained|`793 / 218 / 112`|
|E50|`b380531465c8`|`4acf638f227e`|`4937b25d6c71`|`c1b8c05b2c7c`|4 / 2|نعم|pretrained|`668 / 519 / 536`|
|P50|`55b3ae59cfd0`|`86d5fdd79de3`|`d34ed35b1394`|`64a5c59f02e3`|8 / 2|نعم|لا حقل صريح|`11902 / 1484 / 1477`|
|P05|`393239c093a6`|`af7602ac9c93`|`7e4d8e818882`|`b35b57a52a8e`|8 / 2|نعم|لا حقل صريح|`11902 / 1484 / 1477`|
|F03|`8dde007fc585`|`99640352da37`|`88efcab82841`|`769d2a079071`|8 / 2|نعم|لا حقل صريح|`947 / 15 / 58`|
|F20|`8f956133b5be`|`054413042594`|`f5506e836cb0`|`ad0908d6fea1`|8 / 2|نعم|لا حقل صريح|`947 / 15 / 58`|
|K01|`2db232fda8b4`|`fec8395efaa0`|`140393464313`|`b61d1939ed66`|4 / 0|نعم|pretrained|`261 / 26 / 12`|
|V20|`90d440059ea3`|`1826bfa59166`|`ff55b5447634`|`ac853dcc91be`|8 / 1|لا|pretrained|`793 / 218 / 112`|
|Q01|`1da98b37f4ea`|`6194d168666b`|`d739c57928b1`|`3a2fca3cae69`|4 / 0|لا|pretrained|`57 / 13 / 15`|
|Q02|`81c93ecd63dc`|`aae44a21103b`|`98423781805e`|`7722cdc2d0b3`|4 / 0|لا|pretrained|`57 / 13 / 15`|
|Q03|`8c1fc1197769`|`832a91cfb7d6`|`e0b535ec7ff4`|`a875fd649354`|4 / 0|لا|scratch|`57 / 13 / 15`|
|Q04|`f541446a2793`|`8ca549917b7c`|`89c793d1cf3d`|`81aaf6f5e1ae`|4 / 0|لا|custom|`57 / 13 / 15`|
|Q05|`0d882818bb27`|`35cdc609ca43`|`55ba4bd41cc5`|`0bcf8e9df121`|4 / 0|لا|pretrained|`57 / 13 / 15`|
|Q06|`eac54f020cd9`|`727d74ed9215`|`ff3da8dbbdcf`|`bbce15108e76`|4 / 2|نعم|pretrained|`57 / 13 / 15`|

تعبّر تهيئة التشغيل المستأنف عن أصل التجربة. وثّق E03 استعادة المحسّن في جلستي المتابعة. قورنت البصمات الكاملة للأوزان في الحافظات الأربع عشرة بالبيان. طابقت البصمات أيضاً الأوزان الخمسة عشر المسجلة في قاعدة SQLite المقروءة بوضع القراءة فقط مع أصولها، منها نسختان محمولتان لهما البصمة نفسها لوزن S50. لم تُفك كائنات الموديل. المقارنة الرقميّة مع الملفات لا تعادل إثبات مأمونية وزن مجهول.

### سجل الاستبعاد

|حافظة|الدليل|
|---|---|
|`job-cmy5mgrcl006fw1h8wlxd3zbi`|حالة ملف متقادمة ورد فيها running وسجل المهمة ملغى.|
|`job-cmy5nshca0001w15s5wrkh9m4`|انقطاع بعد صفين. وثّق E03 عدم اتساق نقطة الاستعادة.|
|`job-cmy5o07lo0001w1hgmzcwxdm2`|ملغاة دون تقييمين.|
|`portable-17c8ae8c-e410-4b68-a5ae-b3f7e8175c58`|تقييمان محمولان من S50.|
|`portable-d6884a33-7119-463b-acaa-c2e247b24b62`|تقييمان محمولان من S50.|
|`vehicle-santu-20261224T104128Z`|انقطاع مبكر.|
|`vehicle-santu-20261224T104157Z`|فشل مبكر.|
|`yolo11n-20261219T223724Z-bf28301f`|انقطاع الإنهاء بعد ثلاث دورات مع اختبار لاحق. لم يُحتسب ضمن التشغيلات المكتملة.|

حافظات `storage/qa-02/recovery1` إلى `recovery3` أدلة مرحلية للاختبار نفسه. لا تمثّل سجلات مستقلة نهائية أخرى. لا يدل وجود مجلد أو صورة رسم على نجاح كل مراحل التدريب.

### من البيانات الخام إلى العرض

1. يكتب المدرّب `results.csv`. ترسم الأشكال 10 إلى 14 عمود `epoch` مقابل `metrics/mAP50-95(B)` للتجارب S50 وE50 وP50، ثم `metrics/precision(B)` و`metrics/recall(B)` و`metrics/mAP50(B)` للتجربة S50. أزواج الخسائر هي `train/box_loss` ونظيره في التحقق ثم `cls_loss` و`dfl_loss` للبادئتين. كل سلسلة تضم 50 قيمة حقيقية.
2. يستعمل `evaluate` أفضل وزن ويمرّر القسم إلى `YOLO.val`. يقرأ `metric_payload` من `metrics.box` القيم `mp, mr, map50, map` وصفوف `class_result`. يُخزن السجل والقياسات والمصفوفة. يمكن لآخر دورة أن تختلف عن نتيجة تقييم أفضل وزن.
3. ينشر `api_worker.run` حالة المهمة ونتائجها. يحصل `syncJob` على المراجع، ويتحقق `registerTrainedModel` من البصمة. هذه آلية التشغيل داخل التطبيق. انظر سكريبتات L12 لتسجيل التجارب الخارجية.
4. يجمع `loadEvaluationModels` ملف كل قسم ويعطي أولوية لسجل CSV عند رسم الدورات. يقرأ `HistoryChart` سلاسل SVG. يستعمل `EvaluationDashboard` أيضاً أعمدة Recharts وصوراً محفوظة عند توافرها.
5. يكتب `infer` مستقلاً لائحة الكشوف وإحداثياتها. يسجّل `enrich_detections` قراءة مستقلة. يمر الاقتراح عبر `knowledgeForPredictions` وتخضع أهلية الربط الآلي لـ `eligibleAutomaticIdentifier`. تمر المراجعة الصريحة عبر `checkedReview`، وتُحفظ نسخة من الحقول بواسطة `snapshotData`.

## أساس الحساب في المكتبة المثبّتة

المسارات التالية نسبة إلى `ultralytics/` في حزم البيئة الافتراضية. الإصدار المقاس `8.3.253`. لا تحتاج نسخة التقرير إلى تحميل المكتبة. راجع [شجرة الإصدار الرسمية](https://github.com/ultralytics/ultralytics/tree/v8.3.253/ultralytics) عند المقارنة بنسخة أخرى.

|الملف|بداية SHA-256|علامات الأسطر|
|---|---|---|
|`cfg/models/11/yolo11.yaml`|`43d8a7c86acc`|المقاييس 11–15، الكتل ومخارج Detect حتى السطر 50|
|`cfg/default.yaml`|`28a10d487a25`|معاملات الخسارة 101–103 والقيمة الاسمية للدفعة 106|
|`utils/loss.py`|`b7ecfbaa4bea`|`class DFLoss @ 87`، `class BboxLoss @ 108`، `class v8DetectionLoss @ 194`، `def preprocess @ 217`، `def preprocess @ 666`|
|`utils/tal.py`|`89a6cb4e28fe`|`class TaskAlignedAssigner @ 12`، `def dist2bbox @ 368`|
|`utils/metrics.py`|`4a9c8c1a7b91`|`def bbox_iou @ 80`، `def compute_ap @ 715`، `def ap_per_class @ 747`|
|`engine/trainer.py`|`ae25708dfff8`|`def _do_train @ 359`، `def optimizer_step @ 682`، `def preprocess_batch @ 692`، `def build_optimizer @ 918`|
|`engine/validator.py`|`daba9d56de21`|`def match_predictions @ 266`، `def preprocess @ 325`|
|`engine/predictor.py`|`9de6263435f6`|`def preprocess @ 151`|
|`nn/modules/conv.py`|`f565250731c3`|`class Conv @ 39`|
|`nn/modules/head.py`|`575cd258df80`|`class Detect @ 26`|
|`nn/tasks.py`|`9c784fdd1f2b`|اختيار v8DetectionLoss للكشف الاعتيادي|
|`models/yolo/detect/train.py`|`f8f1c7ea2efa`|`def preprocess_batch @ 107`|
|`models/yolo/detect/val.py`|`f944eb546dc7`|`def preprocess @ 63`|
|`models/yolo/detect/predict.py`|`49cb7e530903`|`def construct_result @ 109`|
|`utils/nms.py`|`cefd6b3b3305`|`def non_max_suppression @ 13`|
|`utils/ops.py`|`9d6bd32c9481`|`def scale_boxes @ 102`|
|`data/augment.py`|`6a1a847b6641`|`class LetterBox @ 1509`|

من المواضع الحاسمة في `utils/loss.py` الأسطر 97–105 لتوزيع الحافة و127–135 لوزن الصناديق و194–302 للدالة الثلاثية. يقابلها `utils/tal.py` عند 118–119 و179 و192 و306. في `engine/trainer.py` راجع 341–343 و427–435 و682–690 و942–943. في `utils/metrics.py` راجع 141 و373–392 و728–739 و788–839 و961. في `engine/validator.py` راجع 283–305 للمطابقة. في `nn/modules/head.py` راجع 89 و166–167 لفك التوزيع ودرجة الفئة.

## مراجع رسمية وعلمية

- U1 · [Ultralytics · YOLO11](https://docs.ultralytics.com/models/yolo11)، جداول الكشف المنشورة على COCO.
- U2 · [YOLO11 · v8.3.253](https://github.com/ultralytics/ultralytics/blob/v8.3.253/ultralytics/cfg/models/11/yolo11.yaml)، ملف البنية ومخارج الكشف.
- U3 · [Detection loss · v8.3.253](https://github.com/ultralytics/ultralytics/blob/v8.3.253/ultralytics/utils/loss.py)، دوال الخسارة وتطبيع الأهداف.
- U4 · [Metrics · v8.3.253](https://github.com/ultralytics/ultralytics/blob/v8.3.253/ultralytics/utils/metrics.py)، التكامل والمصفوفة ومعيار الاختيار.
- T1 · [PyTorch · v2.7.1](https://github.com/pytorch/pytorch/blob/v2.7.1/torch/nn/modules/conv.py)، الالتفاف وترتيب الأبعاد.
- T2 · [PyTorch 2.7 · Autograd](https://docs.pytorch.org/docs/2.7/notes/autograd.html)، تسجيل العمليات وحساب المشتقات.
- O1 · [Tesseract · CLI](https://tesseract-ocr.github.io/tessdoc/Command-Line-Usage.html)، سطر الأوامر ومخرجات الكلمات.
- O2 · [RapidOCR · ONNX Runtime 1.4.4](https://pypi.org/project/rapidocr-onnxruntime/1.4.4/)، حزمة التعرف الاختيارية.
- P1 · [Redmon et al. · YOLO](https://arxiv.org/abs/1506.02640)، فكرة الكشف بمرور واحد، `arXiv:1506.02640`.
- P2 · [Zheng et al. · Distance-IoU](https://arxiv.org/abs/1911.08287)، المسافة وشكل الصندوق، `arXiv:1911.08287`.
- P3 · [Li et al. · Generalized Focal Loss](https://arxiv.org/abs/2006.04388)، توزيع إحداثيات الحواف، `arXiv:2006.04388`.
- P4 · [Feng et al. · TOOD](https://arxiv.org/abs/2108.07755)، مواءمة التصنيف والتموضع، `arXiv:2108.07755`.
- P5 · [Lin et al. · Microsoft COCO](https://arxiv.org/abs/1405.0312)، سياق مجموعة المقارنة، `arXiv:1405.0312`.
- P6 · [Kingma & Ba · Adam](https://arxiv.org/abs/1412.6980)، العزوم والتحديث التكيفي، `arXiv:1412.6980`.

## خريطة أدلة المستودع

الأسماء الواردة بجانب الملفات مفاتيح بحث من التعريفات المحلية وليست واجهات عامة بالضرورة. أرقام الأسطر تشير إلى بدايات مختارة. تشير البصمات إلى أول 12 خانة سداسية من SHA-256. التاريخ والنسخ في التقرير تخص بيئة الفحص. تؤخذ نسخ حزم JavaScript من `node_modules` وإصدارات Python من `importlib.metadata` في البيئة المحلية. لا تُنشر متغيرات التشغيل الخاصة. اقتصر فحص خيار القراءة على تحديد اسم المحرك.

### L01 · الإصدارات والتشغيل

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`package.json`](../../package.json) | `455786e7739a` | مراجعة الملف |
| [`package-lock.json`](../../package-lock.json) | `ca5dd8e82762` | مراجعة الملف |
| [`scripts/start-local.mjs`](../../scripts/start-local.mjs) | `99f534eb046a` | `stop @ 19` |
| [`scripts/engine-python.mjs`](../../scripts/engine-python.mjs) | `bbc7b89a6f51` | `engineRuntime @ 4` |
| [`scripts/local-origin.mjs`](../../scripts/local-origin.mjs) | `518e2ba30f6d` | `validateLocalWebOrigin @ 2` |
| [`ai/install-profile.py`](../../ai/install-profile.py) | `1c0915ce3de5` | `main @ 12` |
| [`ai/requirements/cpu.txt`](../../ai/requirements/cpu.txt) | `f36b3bf7ca8f` | مراجعة الملف |
| [`ai/requirements/cuda.txt`](../../ai/requirements/cuda.txt) | `18fce10cc735` | مراجعة الملف |
| [`ai/requirements/app.txt`](../../ai/requirements/app.txt) | `35dd9ae7310c` | مراجعة الملف |
| [`ai/requirements/ocr-experimental.txt`](../../ai/requirements/ocr-experimental.txt) | `27b83d12af20` | مراجعة الملف |
| [`docs/installation.md`](../../docs/installation.md) | `a0ff0cafa606` | مراجعة الملف |

### L02 · هوية المستخدم والجلسة وحدود المشروع

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/auth.ts`](../../src/server/auth.ts) | `effb28ff5a9f` | `auth @ 12` |
| [`src/server/auth/require-session.ts`](../../src/server/auth/require-session.ts) | `32cf7915ab88` | `requireSession @ 4` |
| [`src/server/management/access.ts`](../../src/server/management/access.ts) | `451890550cd3` | `managementAccess @ 5` |
| [`src/app/(platform)/layout.tsx`](../../src/app/%28platform%29/layout.tsx) | `b289efed7ff8` | مراجعة الملف |
| [`src/server/projects/service.ts`](../../src/server/projects/service.ts) | `a3b5fd5ebd59` | مراجعة الملف |
| [`prisma/schema.prisma`](../../prisma/schema.prisma) | `97cd5a5248f6` | مراجعة الملف |
| [`scripts/create-admin.ts`](../../scripts/create-admin.ts) | `e1425d242a4e` | مراجعة الملف |
| [`scripts/reset-admin.ts`](../../scripts/reset-admin.ts) | `928ef16312fa` | `ResetError @ 9`، `databaseFile @ 23`، `backupDatabase @ 33`، `main @ 52` |

### L03 · العقود والتزامن والتسجيل

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/ai/client.ts`](../../src/server/ai/client.ts) | `608e95de79a0` | `submissionErrorCode @ 24`، `EngineError @ 31`، `engineFailure @ 39`، `engineErrorResponse @ 44`، `engineErrorStatus @ 48`، `request @ 58`، `aiEngine @ 77` |
| [`src/server/ai/contracts.ts`](../../src/server/ai/contracts.ts) | `1736793c57cc` | `identifierConfigSchema @ 37`، `engineResultSchema @ 40`، `inferenceResultSchema @ 42`، `trainingResultSchema @ 43`، `jobResultSchema @ 44` |
| [`src/server/ai/sync.ts`](../../src/server/ai/sync.ts) | `2611364cd98e` | `registerTrainedModel @ 14`، `syncJob @ 57` |
| [`src/server/ai/public-job-error.ts`](../../src/server/ai/public-job-error.ts) | `b3003a9639b0` | `publicJobError @ 2`، `publicEngineJob @ 6` |
| [`src/server/ai/safe-preflight.ts`](../../src/server/ai/safe-preflight.ts) | `9ebfa945efa7` | `safePreflight @ 11` |
| [`src/app/api/jobs/route.ts`](../../src/app/api/jobs/route.ts) | `0e7ec7287093` | `JobValidationError @ 18`، `resultModelId @ 22`، `session @ 24`، `GET @ 26`، `POST @ 34` |
| [`src/app/api/jobs/[id]/route.ts`](../../src/app/api/jobs/%5Bid%5D/route.ts) | `e87c88888d81` | `allowed @ 13`، `GET @ 15`، `POST @ 16`، `PATCH @ 18`، `DELETE @ 19` |
| [`src/server/jobs/history.ts`](../../src/server/jobs/history.ts) | `305488d9070a` | `trainingRecord @ 14`، `jobHistory @ 34` |

### L04 · خدمة المحرك والعمليات والعتاد

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`ai/src/localvision_ai/api.py`](../../ai/src/localvision_ai/api.py) | `c53e466655ab` | `authorized @ 44`، `trusted_model @ 80`، `refresh @ 163`، `submit @ 200`، `identifier_ocr @ 247`، `validate_dataset @ 300`، `validate_model @ 309`، `training_preflight @ 362`، `preflight @ 459`، `job_status @ 502` |
| [`ai/src/localvision_ai/api_worker.py`](../../ai/src/localvision_ai/api_worker.py) | `85f736a6f32a` | `run @ 19` |
| [`ai/src/localvision_ai/artifacts.py`](../../ai/src/localvision_ai/artifacts.py) | `f3d95f43a193` | `write_json @ 14`، `checksum @ 29`، `training_history @ 37`، `model_manifest @ 44` |
| [`ai/src/localvision_ai/hardware.py`](../../ai/src/localvision_ai/hardware.py) | `e8cf288c3998` | `cuda_oom @ 13`، `probe_cuda @ 19`، `cuda_status @ 43`، `ocr_status @ 57`، `inspect @ 78` |

### L05 · البيانات والوسوم وأمان الاستيراد

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/datasets/yolo.ts`](../../src/server/datasets/yolo.ts) | `f334049dadef` | `resolveYoloSplitPaths @ 20`، `validateYoloZip @ 125`، `validateEntries @ 133` |
| [`src/server/datasets/service.ts`](../../src/server/datasets/service.ts) | `44601da70281` | `DuplicateDatasetArchive @ 12`، `sameDatasetArchive @ 14`، `importYoloDataset @ 31` |
| [`src/server/datasets/explorer.ts`](../../src/server/datasets/explorer.ts) | `7262fe536cba` | `within @ 12`، `validDatasetRelative @ 13`، `datasetRoot @ 14`، `splitDirectories @ 15`، `listDatasetImages @ 30`، `labelPath @ 64`، `approvedDatasetImage @ 65` |
| [`src/lib/dataset-guide.ts`](../../src/lib/dataset-guide.ts) | `0b6c4552a1be` | `exampleLabel @ 2`، `exampleYaml @ 4`، `exampleTree @ 15` |
| [`src/lib/class-colors.ts`](../../src/lib/class-colors.ts) | `900e233f177c` | `validClassColor @ 5`، `nextClassColor @ 7`، `hslToHex @ 18`، `resolveClassColors @ 27`، `classColorsByName @ 42` |
| [`ai/src/localvision_ai/datasets.py`](../../ai/src/localvision_ai/datasets.py) | `fdb84162c247` | `DatasetInfo @ 14`، `class_names @ 27`، `annotation @ 42`، `_within @ 61`، `_split_directory @ 68`، `_label_path @ 89`، `load_dataset @ 98`، `write_training_yaml @ 153` |

### L06 · اختيار البناء والأوزان والقوالب

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/lib/training-presets.ts`](../../src/lib/training-presets.ts) | `b5a21bea6321` | `initial @ 1`، `recommendedPreset @ 15`، `presetSettings @ 19` |
| [`src/components/advanced-training-studio.tsx`](../../src/components/advanced-training-studio.tsx) | `372b6622522c` | `Help @ 39`، `AdvancedTrainingStudio @ 43` |
| [`src/components/compute-device.tsx`](../../src/components/compute-device.tsx) | `033d17db6492` | `useComputeDevice @ 13`، `ComputeDevice @ 38` |
| [`ai/src/localvision_ai/base_models.py`](../../ai/src/localvision_ai/base_models.py) | `2c1219445977` | `status_for @ 42`، `_read_status @ 47`، `_validate_checkpoint @ 96` |

### L07 · التدريب والاستئناف والمراقبة

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/training/prepare.ts`](../../src/server/training/prepare.ts) | `6889e2845f78` | `TrainingPreparationError @ 7`، `trainingInputSchema @ 9`، `prepareTraining @ 17` |
| [`ai/src/localvision_ai/config.py`](../../ai/src/localvision_ai/config.py) | `e2f42e110c3a` | `TrainConfig @ 10`، `safe_run_name @ 88` |
| [`ai/src/localvision_ai/training.py`](../../ai/src/localvision_ai/training.py) | `0e1c1974e677` | `_device @ 21`، `train @ 32`، `resume_eligibility @ 115`، `restored_state @ 155`، `resume @ 169` |
| [`src/app/api/jobs/[id]/monitor/route.ts`](../../src/app/api/jobs/%5Bid%5D/monitor/route.ts) | `54f05b7ab338` | `GET @ 12` |
| [`src/components/training-job-detail.tsx`](../../src/components/training-job-detail.tsx) | `4a96d142070f` | `TrainingJobDetail @ 28` |

### L08 · تجهيز التنبؤ والعارض والاختبار المؤقت

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/components/ai-studio.tsx`](../../src/components/ai-studio.tsx) | `1434ac4450a0` | `jobImageCount @ 34`، `studioUrl @ 39`، `AiStudio @ 50` |
| [`src/components/prediction-page.tsx`](../../src/components/prediction-page.tsx) | `a42853b1fe81` | `PredictionPage @ 13` |
| [`src/components/quick-test-model.tsx`](../../src/components/quick-test-model.tsx) | `3b88c07f1bd6` | `QuickTestModel @ 20` |
| [`src/server/quick-test.ts`](../../src/server/quick-test.ts) | `27785ee52c6c` | `quickTestInput @ 3`، `quickTestConfig @ 5`، `isTemporaryQuickTest @ 8`، `shouldCleanupQuickTest @ 9` |
| [`src/server/quick-test-cleanup.ts`](../../src/server/quick-test-cleanup.ts) | `bd685abbf361` | `cleanupAbandonedQuickTests @ 8` |
| [`src/lib/inference-defaults.ts`](../../src/lib/inference-defaults.ts) | `141b36bad418` | `inferenceDefaults @ 2` |
| [`src/lib/model-prediction.ts`](../../src/lib/model-prediction.ts) | `232b9af41e65` | `modelClassNames @ 2`، `predictionSelectionKey @ 13`، `predictionBlockKey @ 20`، `predictionSelectionError @ 31`، `predictionBlockReason @ 35`، `defaultPredictionDevice @ 41` |
| [`ai/src/localvision_ai/inference.py`](../../ai/src/localvision_ai/inference.py) | `cd9005c19a5f` | `detection_record @ 15`، `infer @ 22` |
| [`src/components/vision-studio.tsx`](../../src/components/vision-studio.tsx) | `68e7ebb1b291` | `VisionStudio @ 17` |
| [`src/lib/vision-viewer.ts`](../../src/lib/vision-viewer.ts) | `5c1193b9d7c2` | `imagePointFromViewport @ 41`، `zoomAtPointer @ 44`، `boxesAtPoint @ 51`، `filterVisionBoxes @ 59` |
| [`src/app/api/quick-tests/route.ts`](../../src/app/api/quick-tests/route.ts) | `2475f1445b41` | `POST @ 17` |
| [`src/app/api/quick-tests/[id]/route.ts`](../../src/app/api/quick-tests/%5Bid%5D/route.ts) | `b549eafe1b7c` | `ReviewConflict @ 13`، `find @ 16`، `GET @ 17`، `PATCH @ 33` |

### L09 · الجاهزية وتبادل الأوزان وإنتاج الأرشيف

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/models/readiness.ts`](../../src/server/models/readiness.ts) | `796b44a99a9b` | `verifyTrustedModel @ 8` |
| [`src/server/models/portable-package.ts`](../../src/server/models/portable-package.ts) | `a9eba05286e6` | مراجعة الملف |
| [`src/server/models/validate-checkpoint.ts`](../../src/server/models/validate-checkpoint.ts) | `367a6eae49a3` | `CheckpointValidationError @ 7`، `validateCheckpoint @ 10` |
| [`src/lib/yolo-export.ts`](../../src/lib/yolo-export.ts) | `d86696376011` | `exportCounts @ 2` |
| [`src/server/exports/stored-zip.ts`](../../src/server/exports/stored-zip.ts) | `8feab12e9795` | `StoredZip @ 6` |
| [`src/server/exports/yolo.ts`](../../src/server/exports/yolo.ts) | `3bd2691fe6f1` | `ExportProblem @ 11`، `annotation @ 31`، `predictionZip @ 50` |
| [`src/app/api/jobs/[id]/yolo/route.ts`](../../src/app/api/jobs/%5Bid%5D/yolo/route.ts) | `dae60788e7d2` | `GET @ 4` |

### L10 · التقييم وقراءة المقاييس

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`ai/src/localvision_ai/evaluation.py`](../../ai/src/localvision_ai/evaluation.py) | `b1b88bef18a3` | `metric_payload @ 15`، `evaluate @ 26` |
| [`src/server/evaluation/load.ts`](../../src/server/evaluation/load.ts) | `864f9ad73ba0` | `readEvaluation @ 16`، `plot @ 22`، `loadEvaluationModels @ 36` |
| [`src/server/evaluation/raw-metrics.ts`](../../src/server/evaluation/raw-metrics.ts) | `06a168a070bf` | `rawMetrics @ 5`، `csvDownload @ 17` |
| [`src/lib/evaluation-data.ts`](../../src/lib/evaluation-data.ts) | `01e9c94976e5` | `metricKeys @ 1`، `trainingHistory @ 27`، `parseTrainingCsv @ 46`، `summarizeSeries @ 61`، `parseEvaluation @ 74` |
| [`src/components/evaluation-dashboard.tsx`](../../src/components/evaluation-dashboard.tsx) | `11db37971e93` | `plotTitle @ 37`، `MetricCards @ 43`، `PlotCard @ 58`، `ClassPerformance @ 68`، `CompareModels @ 96`، `EvaluationDashboard @ 123` |
| [`src/components/training-history.tsx`](../../src/components/training-history.tsx) | `b4795d22b2cc` | `Help @ 35`، `ScoreHelp @ 40`، `Plot @ 44`، `HistoryChart @ 128`، `TrainingHistory @ 148` |

### L11 · قص النص ومطابقته ومراجعته

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`ai/src/localvision_ai/identifier.py`](../../ai/src/localvision_ai/identifier.py) | `b762b0cc239b` | `normalize_identifier @ 17`، `crop_box @ 26`، `associate_plate @ 37`، `recognize_crop @ 72`، `_rapid_ocr @ 91`، `recognize_configured_crop @ 96`، `recognize_rapid_crop @ 153`، `enrich_detections @ 168` |
| [`src/server/identifier-config.ts`](../../src/server/identifier-config.ts) | `4fad28cff4da` | `validateIdentifierConfig @ 11`، `storedIdentifierConfig @ 23` |
| [`src/lib/knowledge.ts`](../../src/lib/knowledge.ts) | `c25c424fa619` | `identifierKey @ 7`، `validateKnowledgeValues @ 12`، `matchIdentifier @ 39`، `matchClass @ 49`، `identifierVariants @ 76` |
| [`src/server/knowledge/linking.ts`](../../src/server/knowledge/linking.ts) | `d7e7afdfae25` | `snapshot @ 15`، `eligibleAutomaticIdentifier @ 20`، `bindModelClasses @ 31`، `modelClassColors @ 42`، `knowledgeForPredictions @ 49`، `snapshotPredictions @ 100`، `identifierMatch @ 116` |
| [`src/server/knowledge/review.ts`](../../src/server/knowledge/review.ts) | `38a21750b264` | `snapshotData @ 9`، `saveReview @ 15`، `checkedReview @ 36` |
| [`src/server/knowledge/vehicle-template.ts`](../../src/server/knowledge/vehicle-template.ts) | `350653db6b77` | `VehicleConflict @ 6`، `definition @ 8`، `ensureFields @ 15`، `applyVehicleTemplate @ 44`، `copyFictionalVehicle @ 49` |
| [`src/app/api/identifier-ocr/route.ts`](../../src/app/api/identifier-ocr/route.ts) | `5566af44c51c` | `POST @ 6` |
| [`src/app/api/identifier-association/route.ts`](../../src/app/api/identifier-association/route.ts) | `6547df038070` | `POST @ 5` |
| [`src/app/api/knowledge/links/route.ts`](../../src/app/api/knowledge/links/route.ts) | `0bbc0cf4a772` | `POST @ 9` |
| [`src/app/api/projects/[id]/knowledge/route.ts`](../../src/app/api/projects/%5Bid%5D/knowledge/route.ts) | `b70d37b01d69` | `filters @ 14`، `matchesSearch @ 15` |

### L12 · طبقة البيانات والعلاقات

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`prisma/schema.prisma`](../../prisma/schema.prisma) | `97cd5a5248f6` | مراجعة الملف |
| [`src/server/db/client.ts`](../../src/server/db/client.ts) | `becf42a9d1d4` | `db @ 3` |
| [`scripts/prepare-db.ts`](../../scripts/prepare-db.ts) | `7890f57b1cb4` | مراجعة الملف |
| [`scripts/import-phase2.ts`](../../scripts/import-phase2.ts) | `8d1a6700e8f4` | مراجعة الملف |
| [`scripts/register-vehicle-comparison.ts`](../../scripts/register-vehicle-comparison.ts) | `bb68c3064bdd` | `ensureAlias @ 22`، `run @ 30` |

### L13 · الحفظ والفحص والنسخ

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/server/storage/service.ts`](../../src/server/storage/service.ts) | `29c8503fffb2` | `storageAreas @ 3`، `ensureSafeSegment @ 7`، `initializeStorage @ 8`، `storagePath @ 9`، `authorizedStoredFile @ 10`، `generatedFileName @ 19` |
| [`src/server/storage/diagnostics.ts`](../../src/server/storage/diagnostics.ts) | `1f665391ccad` | `present @ 9`، `storageUsage @ 11`، `orphanCandidates @ 34`، `storageAreasUsage @ 35`، `diskCapacity @ 39`، `storageDiagnostics @ 44` |
| [`scripts/backup-db.ts`](../../scripts/backup-db.ts) | `0d9adf6504d7` | مراجعة الملف |
| [`src/app/api/projects/[id]/catalog/route.ts`](../../src/app/api/projects/%5Bid%5D/catalog/route.ts) | `d2482b914325` | `FieldError @ 15`، `required @ 16`، `access @ 18`، `GET @ 19`، `POST @ 20` |
| [`.gitignore`](../../.gitignore) | `b5044576e81f` | مراجعة الملف |

### L14 · النطاق المحلي للعرض

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`src/components/app-shell.tsx`](../../src/components/app-shell.tsx) | `3889e3b7374a` | `AppShell @ 22` |
| [`src/components/optional-features.tsx`](../../src/components/optional-features.tsx) | `89f39abb4e23` | مراجعة الملف |
| [`src/components/theme-toggle.tsx`](../../src/components/theme-toggle.tsx) | `84a69e7fcc32` | `ThemeToggle @ 7` |
| [`src/components/language-provider.tsx`](../../src/components/language-provider.tsx) | `a864d72e6c9d` | مراجعة الملف |
| [`src/app/layout.tsx`](../../src/app/layout.tsx) | `5a9fe2a35773` | مراجعة الملف |
| [`src/app/(platform)/[section]/page.tsx`](../../src/app/%28platform%29/%5Bsection%5D/page.tsx) | `1a757753f511` | مراجعة الملف |

### L15 · اختبارات تمثيلية للتتبّع

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`tests/auth-isolation.test.ts`](../../tests/auth-isolation.test.ts) | `c7b578316b12` | `loadAuth @ 10` |
| [`tests/auth-origin-ports.test.ts`](../../tests/auth-origin-ports.test.ts) | `dfd958756616` | مراجعة الملف |
| [`tests/portable-dataset.test.ts`](../../tests/portable-dataset.test.ts) | `1be493c5411c` | `example @ 19` |
| [`tests/prediction-export.test.ts`](../../tests/prediction-export.test.ts) | `c2f267011a2c` | `seed @ 27` |
| [`tests/prediction-studio.test.tsx`](../../tests/prediction-studio.test.tsx) | `6f58a799a514` | `open @ 61`، `files @ 68`، `travel @ 74` |
| [`tests/quick-test-real-model.test.tsx`](../../tests/quick-test-real-model.test.tsx) | `a87226301b55` | مراجعة الملف |
| [`tests/identifier-persistence.test.ts`](../../tests/identifier-persistence.test.ts) | `3cc5108c8e27` | مراجعة الملف |
| [`tests/real-rapidocr-persistence.test.ts`](../../tests/real-rapidocr-persistence.test.ts) | `a16461ecc619` | مراجعة الملف |
| [`tests/qa-knowledge-csv-integration.test.ts`](../../tests/qa-knowledge-csv-integration.test.ts) | `b91eb09d06f3` | مراجعة الملف |
| [`tests/evaluation-data.test.ts`](../../tests/evaluation-data.test.ts) | `259181943a80` | مراجعة الملف |
| [`tests/optional-features.test.tsx`](../../tests/optional-features.test.tsx) | `fd0324bf4885` | مراجعة الملف |
| [`tests/owner-corrections.test.tsx`](../../tests/owner-corrections.test.tsx) | `2be95eb84d30` | مراجعة الملف |
| [`ai/tests/test_core.py`](../../ai/tests/test_core.py) | `838095f14232` | `dataset @ 16`، `test_dataset_validation_unicode_and_generic_names @ 30`، `test_dataset_rejects_bad_labels_and_cross_split_duplicates @ 39`، `test_roboflow_sibling_paths_are_normalized_without_changing_original_yaml @ 53`، `test_split_paths_cannot_escape_dataset_root @ 75`، `test_config_and_artifact_manifest @ 86`، `Boxes @ 102`، `test_metric_and_inference_serialization @ 114` |
| [`ai/tests/test_reliability.py`](../../ai/tests/test_reliability.py) | `77f40972b606` | `test_pid_exit_does_not_clobber_newer_terminal_result @ 46`، `test_checkpoint_must_match_csv_and_original_run @ 72`، `test_restored_state_rejects_restart_missing_optimizer_or_wrong_scheduler @ 88` |
| [`ai/tests/test_identifier.py`](../../ai/tests/test_identifier.py) | `8943aa62841e` | `test_crop_clamps_and_rejects_invalid @ 12`، `test_association_requires_one_candidate @ 19`، `test_fixture_detection_to_ocr_and_association @ 40`، `test_fixture_ocr_unavailable @ 56`، `test_experimental_rapidocr_preserves_score_and_does_not_guess @ 62`، `test_unknown_ocr_backend_is_unavailable @ 69`، `test_consensus_keeps_both_independent_results @ 74` |
| [`ai/tests/test_api.py`](../../ai/tests/test_api.py) | `0e5ea2f6a16a` | `test_identifier_ocr_endpoint_requires_token_and_safe_image @ 14`، `test_engine_auth_health_and_storage_boundaries @ 29`، `test_interrupted_job_reconciliation @ 52`، `test_abandoned_queued_job_is_interrupted @ 66`، `test_model_validation_rejects_wrong_ordered_mapping @ 80` |
| [`ai/tests/test_device_profiles.py`](../../ai/tests/test_device_profiles.py) | `58b68370582e` | `test_profiles_are_mutually_exclusive @ 13`، `test_cuda_requires_working_tensor_execution @ 22`، `test_missing_ocr_dependencies @ 36`، `test_worker_reports_out_of_memory_without_leaking_details @ 43`، `test_device_preflight_and_portable_split_paths @ 61` |
| [`ai/tests/test_advanced_training.py`](../../ai/tests/test_advanced_training.py) | `180a2d92e82f` | `test_catalog_identifies_existing_local_nano_without_claiming_upstream_digest @ 18`، `test_download_checks_size_checksum_and_retry_state @ 32`، `test_configuration_modes_and_effective_ultralytics_parameters @ 56`، `test_resume_requires_interrupted_run_and_optimizer_state @ 73`، `test_dataset_and_device_preflight_uses_real_splits_and_normalized_yaml @ 89`، `test_base_model_routes_require_engine_token_and_reject_unknown_source @ 122` |

### E02 · نتائج القبول والتصدير الأخيرة

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/v1-final-owner-corrections.md`](../../docs/reports/v1-final-owner-corrections.md) | `d395c6253916` | مراجعة الملف |
| [`docs/reports/v1-final-ui-ux-polish.md`](../../docs/reports/v1-final-ui-ux-polish.md) | `61980525174d` | مراجعة الملف |

### E03 · الاستئناف والقراءة والعتاد وتجارب المحرك

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/qa-02-ai-prediction-reliability.md`](../../docs/reports/qa-02-ai-prediction-reliability.md) | `fe448bb56390` | مراجعة الملف |

### E04 · الخرائط وتجربة التصحيح اليدوي

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/vehicle-plate-dataset-comparison.md`](../../docs/reports/vehicle-plate-dataset-comparison.md) | `8b6c4dfbc562` | مراجعة الملف |
| [`scripts/train-vehicle-comparison.py`](../../scripts/train-vehicle-comparison.py) | `c110ff244880` | `main @ 13` |

### E05 · المعدات والتجربة القصيرة

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/phase-2-real-ai-report.md`](../../docs/reports/phase-2-real-ai-report.md) | `e59ab33fe28e` | مراجعة الملف |

### E06 · الترحيل وحدود التحقق المادي

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/cross-platform-stabilization.md`](../../docs/reports/cross-platform-stabilization.md) | `9789e74190c6` | مراجعة الملف |

### E07 · القبول السابق من المتصفح

|الملف|بصمة مختصرة|تعريفات مختارة ورقم السطر|
|---|---|---|
| [`docs/reports/qa-01-functional-stabilization.md`](../../docs/reports/qa-01-functional-stabilization.md) | `355d3fbcdde3` | مراجعة الملف |

## توسيع مخطط العلاقات في الفصل 13

تمثّل الحواف أدناه جميع علاقات المفاتيح الأجنبية الـ22 في المخطط. الحقول المنطقية داخل JSON والروابط التطبيقية لا تظهر كعلاقات تفرضها SQLite. تعني علامة الاستفهام أن الأب اختياري. تتفرد قيمة `classId` في الربط العام وقيمة `objectClassId` في السجل القديم. الكيانات بلا علاقات صريحة هي `Verification` و`AppSetting` و`ModelKnowledgeClassMap`.

|الجدول التابع|المفتاح|الأب|عند الحذف|
|---|---|---|---|
|`Session`|`userId`|`User`|`Cascade`|
|`Account`|`userId`|`User`|`Cascade`|
|`Dataset`|`projectId`|`Project`|`Cascade`|
|`DatasetVersion`|`datasetId`|`Dataset`|`Cascade`|
|`ObjectClass`|`projectId`|`Project`|`Cascade`|
|`ModelRecord`|`projectId`|`Project`|`Cascade`|
|`ModelRecord`|`datasetVersionId`|`DatasetVersion?`|`SetNull`|
|`ImageSource`|`projectId`|`Project`|`Cascade`|
|`ImageSource`|`parentId`|`ImageSource?`|`SetNull`|
|`ImageBatch`|`projectId`|`Project`|`Cascade`|
|`LibraryImage`|`projectId`|`Project`|`Cascade`|
|`LibraryImage`|`sourceId`|`ImageSource?`|`SetNull`|
|`LibraryImage`|`batchId`|`ImageBatch?`|`SetNull`|
|`KnowledgeField`|`projectId`|`Project`|`Cascade`|
|`KnowledgeEntry`|`projectId`|`Project`|`Cascade`|
|`ClassKnowledgeAssociation`|`projectId`|`Project`|`Cascade`|
|`ClassKnowledgeAssociation`|`classId`|`ObjectClass`|`Cascade`|
|`ClassKnowledgeAssociation`|`recordId`|`KnowledgeEntry`|`Restrict`|
|`KnowledgeDetectionLink`|`recordId`|`KnowledgeEntry?`|`SetNull`|
|`KnowledgeRecord`|`objectClassId`|`ObjectClass`|`Cascade`|
|`Activity`|`projectId`|`Project?`|`Cascade`|
|`Job`|`projectId`|`Project`|`Cascade`|

### الترحيلات

تطابقت أسماء الملفات السبعة مع أسماء الترحيلات المنتهية في القاعدة المحلية عند الفحص. لم يُجر أي ترحيل أو تصحيح للبيانات.

|الملف|البصمة|الفحص|
|---|---|---|
| [`prisma/migrations/20261214205631_phase2_platform_core/migration.sql`](../../prisma/migrations/20261214205631_phase2_platform_core/migration.sql) | `6363777301b2` | مراجعة الملف |
| [`prisma/migrations/20261214215942_phase3_job_foundation/migration.sql`](../../prisma/migrations/20261214215942_phase3_job_foundation/migration.sql) | `baaf932b0068` | مراجعة الملف |
| [`prisma/migrations/20261214230000_init/migration.sql`](../../prisma/migrations/20261214230000_init/migration.sql) | `86af9b2986ae` | مراجعة الملف |
| [`prisma/migrations/20261221060000_training_job_name/migration.sql`](../../prisma/migrations/20261221060000_training_job_name/migration.sql) | `4494a72301aa` | مراجعة الملف |
| [`prisma/migrations/20261221180000_platform_management/migration.sql`](../../prisma/migrations/20261221180000_platform_management/migration.sql) | `e8a7091a15d0` | مراجعة الملف |
| [`prisma/migrations/20261222145557_knowledge_base_linking/migration.sql`](../../prisma/migrations/20261222145557_knowledge_base_linking/migration.sql) | `a05e1c44c7d8` | مراجعة الملف |
| [`prisma/migrations/20261222150000_knowledge_model_class_map/migration.sql`](../../prisma/migrations/20261222150000_knowledge_model_class_map/migration.sql) | `0575734b4571` | مراجعة الملف |
