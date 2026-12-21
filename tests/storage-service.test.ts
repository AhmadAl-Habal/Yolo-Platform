import path from "node:path";
import { describe, expect, it } from "vitest";
import { generatedFileName, storagePath } from "@/server/storage/service";

describe("local storage service", () => {
  it("creates generated names without accepting an unsafe extension", () => {
    expect(generatedFileName("jpg")).toMatch(/^[0-9a-f-]+\.jpg$/);
    expect(generatedFileName("../exe")).toMatch(/^[0-9a-f-]+\.exe$/);
  });

  it("rejects traversal attempts in storage segments", () => {
    expect(() => storagePath("images", "../secret")).toThrow("Unsafe storage path segment");
  });

  it("keeps valid locations in the requested storage area", () => {
    expect(storagePath("reports", "project_01", "report_01")).toContain(path.join("files", "reports", "project_01", "report_01"));
  });
});
