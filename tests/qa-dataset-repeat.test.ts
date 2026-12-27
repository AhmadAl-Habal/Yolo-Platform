import { expect, it, vi } from "vitest";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

vi.mock("@/server/db/client", () => ({ db: {} }));
vi.mock("@/server/activity", () => ({ recordActivity: vi.fn() }));

it("compares the entire original archive, including the last chunk, and tolerates older imports", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "localvision-repeat-"));
  vi.stubEnv("STORAGE_ROOT", root);
  try {
    const { storagePath } = await import("@/server/storage/service");
    const { sameDatasetArchive } = await import("@/server/datasets/service");
    const folder = storagePath("datasets", "fixture");
    await mkdir(folder, { recursive: true });
    const bytes = Buffer.alloc(140000, 1);
    expect(await sameDatasetArchive("fixture", bytes)).toBe(false);
    await writeFile(path.join(folder, "original-archive.zip"), bytes);
    expect(await sameDatasetArchive("fixture", bytes)).toBe(true);
    expect(await sameDatasetArchive("fixture", bytes.subarray(1))).toBe(false);
    bytes[bytes.length - 1] = 2;
    expect(await sameDatasetArchive("fixture", bytes)).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});
