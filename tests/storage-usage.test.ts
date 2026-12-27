import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { storageUsage } from "@/server/storage/diagnostics";

describe("read-only storage usage", () => {
  it("counts nested files and bytes across multiple batches", async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), "localvision-storage-qa-"));
    await mkdir(path.join(directory, "nested"));
    await Promise.all(Array.from({ length: 70 }, (_, i) => writeFile(path.join(directory, `file-${i}.txt`), "abc")));
    await writeFile(path.join(directory, "nested", "item.txt"), "hello");
    expect(await storageUsage(directory)).toEqual({ files: 71, bytes: 215 });
    expect(await storageUsage(path.join(directory, "missing"))).toEqual({ files: 0, bytes: 0 });
  });
});
