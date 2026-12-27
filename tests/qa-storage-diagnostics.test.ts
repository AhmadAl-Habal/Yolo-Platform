import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { expect, it, vi } from "vitest";

vi.mock("@/server/db/client", () => ({ db: {
  modelRecord: { findMany: async () => [] },
  libraryImage: { findMany: async () => [] },
  datasetVersion: { findMany: async () => [
    { storageKey: "rejected", status: "INVALID" },
    { storageKey: "ready", status: "READY" },
    { storageKey: "lost", status: "READY" },
  ] },
  job: { findMany: async () => [{
    id: "qa", artifactRefsJson: JSON.stringify({ predictions: { images: [
      { annotatedKey: "qa/run/exists.png" }, { annotatedKey: "qa/run/missing.png" },
    ] } }),
  }] },
} }));

it("distinguishes intentional validation failures from lost dataset and annotation files", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "localvision-diagnostics-"));
  vi.stubEnv("STORAGE_ROOT", root);
  try {
    for (const folder of ["datasets/rejected", "datasets/ready", "analysis/qa/run"]) {
      await mkdir(path.join(root, folder), { recursive: true });
    }
    await writeFile(path.join(root, "datasets/ready/training.yaml"), "names: []");
    await writeFile(path.join(root, "analysis/qa/run/exists.png"), "fixture");
    const { storageDiagnostics } = await import("@/server/storage/diagnostics");
    expect((await storageDiagnostics()).missingEntries).toEqual([
      { code: "MISSING_DATASET", path: "lost" },
      { code: "MISSING_RESULT", path: "qa" },
    ]);
    await writeFile(path.join(root, "analysis/qa/run/missing.png"), "recovered");
    expect((await storageDiagnostics()).missingEntries).toEqual([{ code: "MISSING_DATASET", path: "lost" }]);
  } finally { vi.unstubAllEnvs(); }
});
