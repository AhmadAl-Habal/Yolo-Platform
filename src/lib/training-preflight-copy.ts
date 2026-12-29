import type { Locale } from "@/lib/i18n";

const arabic: Record<string, string> = {
  "BASE_WEIGHTS_UNAVAILABLE": "الأوزان الأساسية غير متاحة أو لم تنجح عملية التحقق منها. راجع سجل المحرك وأعد التثبيت إذا لزم الأمر.",
  "CUSTOM_CHECKPOINT_UNAVAILABLE": "تعذر التحقق من نقطة الحفظ المخصصة. راجع سجل المحرك والنموذج المحدد.",
  "RESUME_CHECKPOINT_UNAVAILABLE": "تعذر التحقق من نقطة استئناف التدريب. راجع سجل المحرك والتجربة المحددة.",
  "UNKNOWN": "فشل فحص مسبق أو ظهر تحذير. راجع سجلات المحرك والمدخلات المحددة.",
  CUDA_OUT_OF_MEMORY: "نفدت ذاكرة GPU. أغلق التطبيقات الأخرى التي تستخدمها. للتدريب جرّب YOLO11n مع إعداد الذاكرة المنخفضة أو اختر CPU.", CPU_ONLY: "نسخة PyTorch تدعم CPU فقط. لاستخدام NVIDIA ثبّت ai/requirements/cuda.txt في ai/.venv ثم أعد تشغيل الخدمتين.", CUDA_EXECUTION_FAILED: "تعذّر تنفيذ فحص CUDA. تحقّق من تعريف NVIDIA ونسخة PyTorch عبر ai/verify-cuda.py أو استخدم CPU.",
  "CUDA_UNAVAILABLE": "تم اختيار CUDA لكن لا يوجد جهاز CUDA متاح؛ اختر CPU صراحةً.",
  "CUSTOM_ARCHITECTURE": "تختلف بنية النموذج المخصص عن البنية المحددة.",
  "CUSTOM_MAPPING": "تختلف مهمة النموذج أو تعيين فئاته عن البيان الموثوق.",
  "TARGET_CLASSES_DIFFER": "تختلف الفئات المستهدفة عن نقطة الحفظ المصدر. سيهيئ Ultralytics رأس كشف مطابقًا؛ راجع مقاييس التحقق.",
  "RESUME_DATASET": "تنتمي نقطة الاستئناف إلى بيانات أو بنية مختلفة.",
  "RESUME_CLASSES": "تغير تعيين فئات البيانات منذ التشغيل المتوقف.",
  "RESUME_DEVICE": "يتطلب الاستئناف جهاز المعالجة المحدد أصلاً.",
  "RESUME_EPOCHS": "يتطلب الاستئناف عدد الدورات الأصلي.",
  "SMALL_TRAIN_SET": "يحتوي تقسيم التدريب على أقل من ١٠٠ صورة؛ قد تختلف النتائج بدرجة كبيرة.",
  "NO_ANNOTATIONS": "لا يحتوي تقسيم التدريب على تسميات للأجسام.",
  "MISSING_CLASS_ANNOTATIONS": "لا توجد تسميات تدريب لفئة واحدة أو أكثر.",
  "IMBALANCED_CLASSES": "تتجاوز نسبة عدم توازن تسميات الفئات ٥ إلى ١.",
  "NO_TEST_SPLIT": "لا يوجد تقسيم اختبار مستقل؛ سيُعرض التحقق فقط.",
  "CPU_SLOW": "قد يستغرق التدريب على CPU وقتًا أطول بكثير من CUDA.",
  "GPU_MEMORY_RISK": "ذاكرة GPU محدودة. استخدم YOLO11n مع الذاكرة المنخفضة أو اختر CPU. قد تفوت الأجسام الصغيرة عند تقليل حجم الصورة.",
  "DISK_CRITICAL": "المساحة المتاحة لنقاط الحفظ والسجلات أقل من ٥١٢ ميبيبايت.",
  "DISK_LOW": "المساحة المتاحة أقل من ٢ غيبيبايت؛ راقب مساحة نقاط الحفظ."
};

/** Unknown and older engine diagnostics retain their original text. */
export function preflightMessage(locale: Locale, code: string | undefined, original: string): string {
  return locale === "ar" && code && Object.hasOwn(arabic, code) ? arabic[code] : original;
}
