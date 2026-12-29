// @vitest-environment jsdom
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ health: vi.fn(), hardware: vi.fn(), systemInfo: vi.fn() }));
vi.mock("@/server/ai/client", () => ({ aiEngine: m }));
vi.mock("@/server/db/client", () => ({ db: { job: { count: async () => 0 }, $queryRaw: async () => [] } }));
vi.mock("@/server/storage/diagnostics", () => ({ diskCapacity: async () => null, storageDiagnostics: async () => ({ capacity: null, areas: {}, missing: [], missingEntries: [], potentialOrphans: [] }) }));
import Status from "@/app/(platform)/system-status/page";
import { LanguageProvider } from "@/components/language-provider";

describe("system status consistency", () => {
  it("does not call a healthy engine offline when hardware details fail", async () => {
    m.health.mockResolvedValue({ status: "ready", version: "fixture", apiVersion: "1" });
    m.hardware.mockRejectedValue(new Error("fixture timeout")); m.systemInfo.mockRejectedValue(new Error("fixture timeout"));
    const html = renderToStaticMarkup(<LanguageProvider initialLocale="en">{await Status()}</LanguageProvider>);
    expect(html).toContain("Connected"); expect(html).toContain("status unavailable; engine details did not respond");
    expect(html).not.toContain("unknown while engine is offline");
  });
  it("renders CPU-only and missing OCR setup guidance without hiding the healthy engine", async () => {
    m.health.mockResolvedValue({ status: "ready", version: "fixture", apiVersion: "1" });
    m.systemInfo.mockResolvedValue({ torch: "2.7.1+cpu", cudaAvailable: false });
    m.hardware.mockResolvedValue({ devices: [{ type: "cpu", name: "CPU", available: true }], cudaIssue: "CPU_ONLY",
      ocrBackend: "consensus", ocrIssues: ["TESSERACT_MISSING", "RAPIDOCR_MISSING"] });
    for (const locale of ["en", "ar"] as const) {
      const html = renderToStaticMarkup(<LanguageProvider initialLocale={locale}>{await Status()}</LanguageProvider>);
      expect(html).toContain("ai/requirements/cuda.txt");
      expect(html).toContain("LOCALVISION_TESSERACT");
      expect(html).toContain("ocr-experimental.txt");
    }
  });
  it("reports offline only when engine health is unavailable", async () => {
    m.health.mockResolvedValue({ status: "unavailable", version: "Unavailable", apiVersion: "Unavailable" });
    const html = renderToStaticMarkup(<LanguageProvider initialLocale="en">{await Status()}</LanguageProvider>);
    expect(html).toContain("unknown while engine is offline");
  });
});
