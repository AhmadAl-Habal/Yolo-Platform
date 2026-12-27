// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { formatCount, formatDate, messages, parseLocale, translate, type MessageKey } from "@/lib/i18n";
import { LanguageProvider, LanguageSwitcher } from "@/components/language-provider";
import { terminology } from "@/lib/terminology";
import { terminologyAr } from "@/lib/terminology-ar";
import { trainingConfigValue } from "@/lib/training-config-value";
import { jobErrorMessageKey, jobFieldMessageKey } from "@/lib/job-validation-message";
import { knowledgeText, knowledgeFieldType, knowledgeFieldError, knowledgeActionError } from "@/lib/i18n-knowledge";
import { viewerText, viewerMessageKeys } from "@/lib/i18n-viewer";
import PlatformError from "@/app/(platform)/error";
import PlatformLoading from "@/app/(platform)/loading";
import { DatasetList } from "@/components/dataset-list";
import { predictionBlockKey, predictionSelectionKey } from "@/lib/model-prediction";
import { IdentifierConfigFields } from "@/components/identifier-config-fields";
import { formatDuration } from "@/lib/model-presentation";
import { modelValidationMessageKey } from "@/lib/model-validation-message";
import { projectFieldMessageKey } from "@/lib/project-validation";

describe("language foundation", () => {
  it("keeps defined English and Arabic keys aligned and falls back to English", () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.ar).sort());
    expect(Object.keys(terminology).sort()).toEqual(Object.keys(terminologyAr).sort());
    expect(viewerMessageKeys().length).toBeGreaterThan(50);
    for (const key of viewerMessageKeys()) expect(viewerText("ar", key)).not.toBe(key);
    expect(knowledgeText("ar", "Create record")).toBe("إنشاء سجل");
    expect(knowledgeText("ar", "DEMO-123")).toBe("DEMO-123");
    expect(knowledgeFieldType("ar", "LONG_TEXT")).toBe("نص طويل");
    expect(knowledgeFieldType("en", "LONG_TEXT")).toBe("long text");
    expect(knowledgeFieldType("ar", "CUSTOM_TYPE")).toBe("custom type");
    expect(trainingConfigValue("ar", "init_mode", "pretrained")).not.toBe("pretrained");
    expect(trainingConfigValue("ar", "optimizer", "OwnerName")).toBe("OwnerName");
    expect(trainingConfigValue("en", "cache", "disk")).toBe("Disk");
    expect(jobErrorMessageKey("RESUME_SETTINGS_MISMATCH")).toBe("trainingResumeSettingsMismatch");
    expect(jobErrorMessageKey("IMAGES_UNAVAILABLE")).toBe("jobImagesUnavailable");
    expect(jobFieldMessageKey("configuration.iou")).toBe("jobIouInvalid");
    expect(jobErrorMessageKey("unknown")).toBeNull();
    expect(knowledgeFieldError("ar", "REQUIRED", "Original error")).toBe("هذا الحقل مطلوب.");
    expect(knowledgeFieldError("ar", "KEY_FORMAT", "Original error")).toContain("مفتاحًا");
    expect(knowledgeFieldError("ar", "DEFAULT_REQUIRED", "Original error")).toContain("للسجلات الحالية");
    expect(knowledgeFieldError("en", "KEY_FORMAT", "Original error")).toBe("Original error");
    expect(knowledgeFieldError("ar", "UNKNOWN", "Original error")).toBe("Original error");
    expect(knowledgeActionError("ar", "CSV_MAPPING", "Original error")).toContain("حقل صالح");
    expect(knowledgeActionError("ar", "UNKNOWN", "Original error")).toBe("Original error");
    expect(modelValidationMessageKey("CHECKSUM_REQUIRED")).toBe("modelChecksumRequired");
    expect(modelValidationMessageKey("unknown diagnostic")).toBeNull();
    expect(projectFieldMessageKey("name", "too_small")).toBe("projectNameMin");
    expect(projectFieldMessageKey("slug", "invalid_format")).toBe("projectSlugInvalid");
    expect(projectFieldMessageKey("unknown", "unknown")).toBe("projectFieldInvalid");
    expect(parseLocale("ar")).toBe("ar"); expect(parseLocale("unknown")).toBe("en");
    expect(translate("ar", "prediction")).toBe("التنبؤ");
    expect(translate("ar", "missing-key" as MessageKey)).toBe("missing-key");
    expect(formatCount(1234, "en")).toBe("1,234");
    expect(formatCount(1234, "ar")).not.toBe("");
    expect(formatDate(new Date("2026-01-02T00:00:00Z"), "en")).toContain("2026");
    expect(formatDuration(65, "en")).toBe("1m 5s");
    expect(formatDuration(65, "ar")).toContain("د");
    expect(formatDuration(null, "ar")).toBe("غير متاح");
  });
  it("persists selection and changes document direction", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.appendChild(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="en"><LanguageSwitcher/></LanguageProvider>));
    const select = element.querySelector("select")!;
    await act(async () => { select.value = "ar"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(document.documentElement.lang).toBe("ar"); expect(document.documentElement.dir).toBe("rtl"); expect(document.cookie).toContain("localvision-language=ar");
    await act(async () => { select.value = "en"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(document.documentElement.dir).toBe("ltr");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("renders workspace loading and error controls in Arabic", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.appendChild(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><PlatformLoading/><PlatformError error={new Error("hidden")} reset={() => {}}/></LanguageProvider>));
    expect(element.textContent).toContain("جارٍ تحميل مساحة العمل");
    expect(element.textContent).toContain("تعذر تحميل هذه الصفحة");
    expect(element.textContent).toContain("إعادة المحاولة");
    expect(element.textContent).not.toContain("This page could not be loaded");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("provides Arabic messages for representative dataset, training, model, prediction and result controls", () => {
    const cases: Array<[MessageKey, string]> = [
      ["datasetImportTitle", "استيراد مجموعة بيانات YOLO"],
      ["uiStartTraining", "بدء التدريب"],
      ["uiCompareModels", "مقارنة النماذج"],
      ["uiSaveToResults", "حفظ في النتائج"],
      ["uiSources", "المصادر"],
      ["uiNoSavedResultsMatchTheseFilters", "لا توجد نتائج محفوظة تطابق عوامل التصفية."],
    ];
    for (const [key, expected] of cases) {
      expect(translate("ar", key)).toBe(expected);
      expect(translate("en", key)).not.toBe(key);
    }
  });
  it("renders localized dataset search and keeps project data unchanged", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.appendChild(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><DatasetList items={[{ id: "d", name: "Demo PPE", project: "Example project", version: 1, status: "READY", archived: false, createdAt: "2026-01-02T00:00:00Z", images: 12, annotations: 10, classes: 2 }]}/></LanguageProvider>));
    expect(element.querySelector('[aria-label="البحث في مجموعات البيانات"]')).not.toBeNull();
    expect(element.textContent).toContain("Demo PPE");
    expect(element.textContent).toContain("Example project");
    expect(element.textContent).toContain("تاريخ الاستيراد");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("maps prediction prerequisites to stable localized keys", () => {
    expect(predictionSelectionKey(0, 0)).toBe("reasonImage");
    expect(predictionSelectionKey(0, 101)).toBe("reasonLimit");
    const key = predictionBlockKey({ projectId: "p", modelId: "m", existingCount: 0, newCount: 10, engine: "offline", busy: false, awaitingJob: false });
    expect(key).toBe("reasonOffline");
    expect(translate("ar", key!)).toContain("غير متصل");
  });
  it("renders OCR class settings in Arabic without translating the class names", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ classes: ["license-plate", "vehicle"], config: { plateClasses: ["license-plate"], vehicleClasses: ["vehicle"] } }) })));
    const element = document.createElement("div"); document.body.appendChild(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><IdentifierConfigFields modelId="m" onChange={() => {}}/></LanguageProvider>));
    expect(element.textContent).toContain("فئات اللوحات");
    const inputs = [...element.querySelectorAll<HTMLInputElement>("input[value]:checked")].filter(item => item.value !== "on");
    expect(inputs.map((input) => input.value)).toEqual(["license-plate", "vehicle"]);
    expect(inputs.every((input) => input.dir === "auto")).toBe(true);
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});

