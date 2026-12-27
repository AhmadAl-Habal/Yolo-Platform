import type { Locale } from "@/lib/i18n";

const arabic: Record<string, string> = {
  "Overview": "نظرة عامة",
  "Records": "السجلات",
  "Fields": "الحقول",
  "Class Associations": "روابط الفئات",
  "Import / Export": "الاستيراد / التصدير",
  "Project": "المشروع",
  "Each project has its own fields, records and class associations.": "لكل مشروع حقوله وسجلاته وروابط فئاته الخاصة.",
  "Knowledge Base sections": "أقسام قاعدة المعرفة",
  "Loading project knowledge…": "جارٍ تحميل قاعدة معرفة المشروع…",
  "Records in current filter": "السجلات في التصفية الحالية",
  "Manage records": "إدارة السجلات",
  "Configured fields": "الحقول المُعدّة",
  "Configure fields": "إعداد الحقول",
  "Linked detection classes": "فئات الكشف المرتبطة",
  "Manage links": "إدارة الروابط",
  "Class associations add general information about a detected category. Identifier or manual links refer to a specific record. YOLO does not read serial numbers or identify individual assets.": "تضيف روابط الفئات معلومات عامة عن الفئة المكتشفة. يشير المعرّف أو الرابط اليدوي إلى سجل محدد. لا يقرأ YOLO الأرقام التسلسلية ولا يحدد الأصول الفردية.",
  "Active": "نشط",
  "Archived": "مؤرشف",
  "All": "الكل",
  "Name": "الاسم",
  "Recently updated": "الأحدث تحديثاً",
  "Recently created": "الأحدث إنشاءً",
  "Record": "السجل",
  "Identifier": "المعرّف",
  "Updated": "آخر تحديث",
  "State": "الحالة",
  "No records match this view. Create one using the form.": "لا توجد سجلات تطابق هذا العرض. أنشئ سجلاً باستخدام النموذج.",
  "Previous": "السابق",
  "Next": "التالي",
  "Edit record": "تعديل السجل",
  "New record": "سجل جديد",
  "New": "جديد",
  "Name *": "الاسم *",
  "Description": "الوصف",
  "Unique identifier (optional)": "المعرّف الفريد (اختياري)",
  "Choose": "اختر",
  "Yes": "نعم",
  "No": "لا",
  "Save record": "حفظ السجل",
  "Create record": "إنشاء سجل",
  "Duplicate": "نسخ",
  "Archive": "أرشفة",
  "Restore": "استعادة",
  "Delete": "حذف",
  "Archive this record? Saved result snapshots will remain.": "هل تريد أرشفة هذا السجل؟ ستبقى لقطات النتائج المحفوظة.",
  "Permanently delete this unlinked record?": "هل تريد حذف هذا السجل غير المرتبط نهائياً؟",
  "Linked records cannot be deleted; archive them instead. Saved result snapshots retain their original information.": "لا يمكن حذف السجلات المرتبطة؛ يمكنك أرشفتها. تحتفظ النتائج المحفوظة بمعلوماتها الأصلية.",
  "Search records": "البحث في السجلات",
  "Search names, identifiers or descriptions": "ابحث في الأسماء أو المعرّفات أو الأوصاف",
  "Record state": "حالة السجل",
  "Sort records": "ترتيب السجلات",
  "Choose CSV file": "اختيار ملف CSV",
  "No fields yet. Add a field for structured information.": "لا توجد حقول بعد. أضف حقلاً للمعلومات المنظمة.",
  "Edit field": "تعديل الحقل",
  "Add field": "إضافة حقل",
  "Save field": "حفظ الحقل",
  "Display name *": "اسم العرض *",
  "Internal key *": "المفتاح الداخلي *",
  "Type": "النوع",
  "Default value": "القيمة الافتراضية",
  "Options, one per line": "الخيارات، خيار في كل سطر",
  "Minimum": "الحد الأدنى",
  "Maximum": "الحد الأقصى",
  "Minimum length": "الحد الأدنى للطول",
  "Maximum length": "الحد الأقصى للطول",
  "No classes in this project yet.": "لا توجد فئات في هذا المشروع بعد.",
  "No general record": "لا يوجد سجل عام",
  "inactive": "غير نشط",
  "Export records": "تصدير السجلات",
  "Export": "تصدير",
  "Import CSV": "استيراد CSV",
  "Download template": "تنزيل القالب",
  "Map each CSV column to one field. Choose Ignore for unused columns.": "اربط كل عمود CSV بحقل واحد. اختر تجاهل للأعمدة غير المستخدمة.",
  "Ignore": "تجاهل",
  "Preview": "معاينة",
  "Changes saved.": "تم حفظ التغييرات.",
  "Could not save changes.": "تعذر حفظ التغييرات.",
  "Hide this field from forms? Existing record values remain in the database.": "هل تريد إخفاء هذا الحقل من النماذج؟ ستبقى قيم السجلات في قاعدة البيانات.",
  "Record for": "السجل الخاص بالفئة",
  "Move field up": "نقل الحقل إلى أعلى",
  "Move field down": "نقل الحقل إلى أسفل",
  "required": "مطلوب",
  "unique": "فريد",
  "Could not load Knowledge Base.": "تعذر تحميل قاعدة المعرفة."
};

export function knowledgeText(locale: Locale, text: string): string {
  return locale === "ar" ? (arabic[text] ?? text) : text;
}

const fieldTypes: Record<string, string> = { TEXT: "نص", LONG_TEXT: "نص طويل", INTEGER: "عدد صحيح", DECIMAL: "عدد عشري", NUMBER: "رقم", BOOLEAN: "نعم أو لا", DATE: "تاريخ", URL: "رابط", EMAIL: "بريد إلكتروني", SELECT: "اختيار", IDENTIFIER: "معرّف" };

/** Translate known field type codes, never user-defined labels or values. */
export function knowledgeFieldType(locale: Locale, type: string): string {
  if (locale === "ar" && Object.hasOwn(fieldTypes, type)) return fieldTypes[type];
  return type.replaceAll("_", " ").toLowerCase();
}

const fieldErrors: Record<string, string> = { MAX_80: "استخدم ٨٠ حرفًا كحد أقصى.", MAX_160: "استخدم ١٦٠ حرفًا كحد أقصى.", KEY_FORMAT: "ابدأ بحرف إنجليزي صغير واستخدم الحروف الإنجليزية الصغيرة والأرقام والشرطة السفلية فقط، واختر مفتاحًا غير محجوز.", TYPE_UNSUPPORTED: "اختر نوع حقل مدعومًا.", OPTIONS_REQUIRED: "أضف خيارًا واحدًا على الأقل.", CONSTRAINTS_INVALID: "أدخل قيمًا رقمية صالحة للحدود.", CONSTRAINT_ORDER: "تحقق من قيم الحد الأدنى والأقصى.", DEFAULT_REQUIRED: "أدخل قيمة افتراضية للسجلات الحالية أو اجعل الحقل اختياريًا.", REQUIRED: "هذا الحقل مطلوب.", BOOLEAN: "اختر نعم أو لا.", INTEGER: "أدخل عددًا صحيحًا.", NUMBER: "أدخل رقمًا صالحًا.", RANGE: "القيمة خارج النطاق المسموح.", TEXT: "أدخل نصًا.", LENGTH: "طول القيمة غير صالح.", OPTION: "اختر قيمة من القائمة.", DATE: "أدخل تاريخًا صالحًا (YYYY-MM-DD).", EMAIL: "أدخل عنوان بريد إلكتروني صالحًا.", URL: "أدخل رابط HTTP أو HTTPS صالحًا.", DUPLICATE: "القيمة مستخدمة مسبقًا في المشروع أو الملف." };

/** Only stable server codes are localized; preserve unknown diagnostics. */
export function knowledgeFieldError(locale: Locale, code: string | undefined, original: string): string {
  return locale === "ar" && code && Object.hasOwn(fieldErrors, code) ? fieldErrors[code] : original;
}

const actionErrors: Record<string, string> = {
  "AUTH_REQUIRED": "انتهت جلستك. سجّل الدخول للمتابعة.",
  "ORIGIN_UNTRUSTED": "عنوان الموقع غير موثوق. استخدم عنوانًا محليًا مهيأً.",
  "PROJECT_NOT_FOUND": "لم يُعثر على المشروع.",
  "INVALID_REQUEST": "الطلب غير صالح. حاول مجددًا.",
  "KNOWLEDGE_VALIDATION_FAILED": "صحح الحقول المحددة وحاول مجددًا.",
  "KNOWLEDGE_LOAD_FAILED": "تعذر تحميل قاعدة المعرفة. حاول مجددًا.",
  "KNOWLEDGE_ACTION_FAILED": "تعذر إكمال إجراء قاعدة المعرفة. حاول مجددًا.",
  "CLASS_INVALID": "اختر فئة صالحة في هذا المشروع.",
  "CSV_READ_FAILED": "تعذرت قراءة ملف CSV. اختر الملف وحاول مجددًا.",
  "RECORD_NOT_FOUND": "لم يُعثر على السجل في هذا المشروع.",
  "FIELD_MOVE_BLOCKED": "لا يمكن نقل الحقل أبعد من ذلك.",
  "FIELD_NOT_FOUND": "لم يُعثر على الحقل في هذا المشروع.",
  "FIELD_IN_USE": "يحتوي هذا الحقل على سجلات. لا يمكن تغيير مفتاحه أو نوعه أو جعله مطلوبًا حتى تحديثها.",
  "FIELD_CONSTRAINTS_CONFLICT": "لا تستوفي السجلات الحالية خيارات الحقل أو قيوده. حدّث السجلات أولًا.",
  "FIELD_DUPLICATES": "تحتوي السجلات على قيم مكررة لهذا الحقل. عالجها قبل تفعيل التفرد.",
  "RECORD_LINKED": "السجل مرتبط بفئات أو نتائج محفوظة. يمكنك أرشفته بدلًا من حذفه.",
  "RECORD_ARCHIVED": "استعد السجل قبل ربطه بفئة.",
  "CSV_SIZE": "اختر ملف CSV أصغر من ٢ ميغابايت.",
  "CSV_QUOTING": "يحتوي CSV على قيمة مقتبسة غير صالحة. تحقق من الفواصل وعلامات الاقتباس ونهايات الأسطر.",
  "CSV_ROWS": "يجب أن يحتوي CSV على ترويسة وألا يتجاوز ١٠٠٠ صف بيانات.",
  "CSV_COLUMNS": "أدخل أسماء أعمدة فريدة وغير فارغة وتأكد من تطابق عدد الخلايا في كل صف مع عدد الأعمدة.",
  "CSV_MAPPING": "اربط كل عمود بحقل صالح واحد.",
  "CSV_INVALID_ROWS": "صحح جميع الصفوف قبل الاستيراد. لم تُضف أي سجلات.",
  "ACTION_UNSUPPORTED": "اختر إجراءً مدعومًا لقاعدة المعرفة.",
  "DUPLICATE_KEY": "المفتاح أو المعرّف مستخدم بالفعل في هذا المشروع."
};

export function knowledgeActionError(locale: Locale, code: unknown, original: string): string {
  const english: Record<string, string> = { AUTH_REQUIRED: "Your session has ended. Sign in to continue.", ORIGIN_UNTRUSTED: "This site address is not trusted. Use a configured local address.", PROJECT_NOT_FOUND: "Project not found.", INVALID_REQUEST: "The request is invalid. Try again.", KNOWLEDGE_VALIDATION_FAILED: "Correct the highlighted fields and try again.", KNOWLEDGE_LOAD_FAILED: "Could not load the Knowledge Base. Try again.", KNOWLEDGE_ACTION_FAILED: "Could not complete the Knowledge Base action. Try again.", CLASS_INVALID: "Choose a class in this project.", CSV_READ_FAILED: "Could not read the CSV file. Choose it and try again.", RECORD_NOT_FOUND: "The record was not found in this project.", FIELD_MOVE_BLOCKED: "This field cannot move further.", FIELD_NOT_FOUND: "The field was not found in this project.", FIELD_IN_USE: "This field has records. Update them before changing its key, type or required setting.", FIELD_CONSTRAINTS_CONFLICT: "Existing records do not satisfy these field options or constraints. Update them first.", FIELD_DUPLICATES: "Existing records contain duplicate values for this field. Resolve them before enabling uniqueness.", RECORD_LINKED: "This record is linked to classes or saved results. Archive it instead.", RECORD_ARCHIVED: "Restore the record before associating it with a class.", CSV_SIZE: "Choose a CSV file under 2 MB.", CSV_QUOTING: "The CSV has an invalid quoted value. Check commas, quotes and line endings.", CSV_ROWS: "CSV must contain a header and at most 1,000 data rows.", CSV_COLUMNS: "Use unique, nonempty column names and the same number of cells in every row.", CSV_MAPPING: "Map each column to one valid field.", CSV_INVALID_ROWS: "Fix every row before importing. No records were added.", ACTION_UNSUPPORTED: "Choose a supported Knowledge Base action.", DUPLICATE_KEY: "That key or identifier already exists in this project." };
  if (typeof code !== "string") return original;
  return locale === "ar" && Object.hasOwn(actionErrors, code) ? actionErrors[code] : locale === "en" && Object.hasOwn(english, code) ? english[code] : original;
}
