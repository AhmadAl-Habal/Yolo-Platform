// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/upload", () => ({ uploadFormData: vi.fn() }));
vi.mock("@/components/ui/file-dropzone", () => ({ FileDropzone: () => <span/> }));
vi.mock("@/components/dataset-explorer", () => ({ DatasetExplorer: () => null }));
import { DatasetImporter } from "@/components/dataset-importer";
import { LanguageProvider } from "@/components/language-provider";
import { uploadFormData } from "@/lib/upload";
import { datasetImportErrorKey } from "@/lib/dataset-import-messages";
import { datasetIssueCodes, datasetIssueText, safeDatasetIssuePath, safeDatasetIssueCode } from "@/lib/dataset-issues";
import { DatasetDetails } from "@/components/dataset-details";
import { readFileSync } from "node:fs";

describe("localized dataset import", () => {
  it("uses stable codes and a safe unknown-code fallback", () => {
    expect(datasetImportErrorKey("DUPLICATE_ARCHIVE")).toBe("importDuplicateArchive");
    expect(datasetImportErrorKey("INVALID_NAME")).toBe("importNameInvalid");
    expect(datasetImportErrorKey("ARCHIVE_TOO_LARGE")).toBe("importArchiveLarge");
    expect(datasetImportErrorKey("an unknown server response")).toBe("importFailed");
  });
  it("covers emitted issue codes and uses safe guidance for legacy diagnostics", () => {
    const source = readFileSync("src/server/datasets/yolo.ts", "utf8");
    const emitted = [...new Set([...source.matchAll(/code:\s*"([A-Z_]+)"/g)].map((match) => match[1]))];
    expect(emitted.length).toBeGreaterThan(15);
    for (const code of emitted) {
      expect(datasetIssueCodes()).toContain(code);
      expect(datasetIssueText("ar", code, "English fallback")).not.toBe("English fallback");
    }
    expect(datasetIssueText("ar", "LEGACY", "Original diagnostic")).not.toContain("Original diagnostic");
    expect(datasetIssueText("en", "LEGACY", "C:\\private\\secret")).not.toContain("private");
    expect(safeDatasetIssuePath("valid/images")).toBe("valid/images");
    for (const value of ["C:\\private\\secret", "/private/file", "../outside", "valid/../../outside", "https://example.com"]) expect(safeDatasetIssuePath(value)).toBeNull();
    expect(safeDatasetIssueCode("MISSING_SPLIT_DIRECTORY")).toBe("MISSING_SPLIT_DIRECTORY");
    expect(safeDatasetIssueCode("/private/file")).toBeNull();
  });
  it("renders a known server validation error in Arabic without changing project names", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.mocked(uploadFormData).mockResolvedValue({ ok: false, status: 400, headers: new Headers(), body: { code: "INVALID_NAME", error: "Enter a dataset name of 2–100 characters.", fields: { name: "Enter a dataset name of 2–100 characters." } } });
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><DatasetImporter projects={[{ id: "p", name: "Owner project" }]} initialProjectId="p"/></LanguageProvider>));
    const form = element.querySelector("form")!;
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(element.textContent).toContain("أدخل اسمًا لمجموعة البيانات");
    expect(element.textContent).toContain("Owner project");
    expect(element.textContent).not.toContain("Enter a dataset name");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("renders a saved issue and preserves the original class and path", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    const version = { id: "d", version: 1, status: "INVALID", dataset: { name: "Owner dataset" }, classMappingJson: JSON.stringify([{ index: 0, name: "forklift" }]), statisticsJson: JSON.stringify({ splitCounts: { train: 1 }, objectCount: 0 }), validationJson: JSON.stringify([{ level: "error", code: "MISSING_SPLIT_DIRECTORY", path: "valid/images", message: "Original diagnostic" }]) };
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><DatasetDetails version={version} classColors={{}}/></LanguageProvider>));
    expect(element.textContent).toContain("مجلد الصور المحدد مفقود أو فارغ");
    expect(element.textContent).toContain("valid/images");
    expect(element.textContent).toContain("forklift");
    expect(element.textContent).toContain("Owner dataset");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
