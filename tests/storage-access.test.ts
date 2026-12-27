import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

let directory = "";
const original = process.env.STORAGE_ROOT;
afterEach(async () => { if (directory) await rm(directory, { recursive: true, force: true }); directory = ""; if (original === undefined) delete process.env.STORAGE_ROOT; else process.env.STORAGE_ROOT = original; vi.resetModules(); });
describe("authorized stored file access", () => {
  it("serves a file extension within its project and rejects traversal", async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "localvision-storage-")); process.env.STORAGE_ROOT = directory; vi.resetModules();
    const { authorizedStoredFile } = await import("@/server/storage/service");
    const root = path.join(directory, "models", "project"); await mkdir(root, { recursive: true });
    const file = path.join(root, "model.pt"); await writeFile(file, "fixture");
    expect(await authorizedStoredFile("models", "project", "model.pt")).toBe(await realpath(file));
    await expect(authorizedStoredFile("models", "project", "../model.pt")).rejects.toThrow(/Unsafe stored filename/);
  });
});
