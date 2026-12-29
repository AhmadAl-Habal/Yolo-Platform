import { access, readdir, stat, statfs } from "node:fs/promises";
import path from "node:path";
import type { Dirent } from "node:fs";
import { db } from "@/server/db/client";
import { storageAreas, storagePath } from "@/server/storage/service";

const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");
const runtimePath = (...parts: string[]) => path.join(/* turbopackIgnore: true */ ...parts);
async function present(name: string) { try { await access(name); return true; } catch { return false; } }
/** Scan without following symlinks; bound concurrent metadata requests for large datasets. */
export async function storageUsage(directory: string) {
  let bytes = 0, files = 0;
  const stack = [directory];
  while (stack.length) {
    const next = stack.pop()!;
    let entries: Dirent<string>[];
    try { entries = await readdir(next, { withFileTypes: true }); } catch { continue; }
    const filesInDirectory: string[] = [];
    for (const entry of entries) {
      const full = runtimePath(next, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) filesInDirectory.push(full);
    }
    for (let index = 0; index < filesInDirectory.length; index += 32) {
      const sizes = await Promise.all(filesInDirectory.slice(index, index + 32).map(async (file) => {
        try { return (await stat(file)).size; } catch { return null; /* file changed during scan */ }
      }));
      for (const size of sizes) if (size !== null) { bytes += size; files++; }
    }
  }
  return { bytes, files };
}
export function orphanCandidates(files: string[], referenced: Iterable<string>) { const known = new Set(referenced); return files.filter((file) => !known.has(file)); }
export async function storageAreasUsage() {
  const areas: Record<string, { bytes: number; files: number }> = Object.fromEntries(await Promise.all(storageAreas.map(async (area) => [area, await storageUsage(runtimePath(root, area))])));
  return areas;
}
export async function diskCapacity() {
  let capacity: { total: number; available: number } | null = null;
  try { const disk = await statfs(root); capacity = { total: Number(disk.blocks) * Number(disk.bsize), available: Number(disk.bavail) * Number(disk.bsize) }; } catch { /* unsupported platform */ }
  return capacity;
}
export async function storageDiagnostics() {
  const [areas, capacity] = await Promise.all([storageAreasUsage(), diskCapacity()]);
  const [models, images, versions, jobs] = await Promise.all([
    db.modelRecord.findMany({ where: { artifactKey: { not: null } }, select: { artifactKey: true } }),
    db.libraryImage.findMany({ select: { storageKey: true } }),
    db.datasetVersion.findMany({ select: { storageKey: true, status: true } }),
    db.job.findMany({ where: { type: "ANALYSIS", artifactRefsJson: { not: null } }, select: { id: true, artifactRefsJson: true } }),
  ]);
  const missing: string[] = [];
  const missingEntries: Array<{ code: string; path: string }> = [];
  const addMissing = (code: string, value: string, original: string) => { missing.push(original); missingEntries.push({ code, path: value }); };
  const modelKeys = models.flatMap((item) => item.artifactKey ? [item.artifactKey] : []);
  for (const key of modelKeys) {
    const [projectId, fileName, extra] = key.split("/");
    if (extra || !projectId || !fileName) { addMissing("INVALID_MODEL", key, `Invalid model reference: ${key}`); continue; }
    try { if (!await present(runtimePath(storagePath("models", projectId), fileName))) addMissing("MISSING_MODEL", key, `Missing model checkpoint: ${key}`); } catch { addMissing("INVALID_MODEL", key, `Invalid model reference: ${key}`); }
  }
  const imageKeys = images.map((item) => item.storageKey);
  for (const key of imageKeys) {
    const [projectId, fileName, extra] = key.split("/");
    if (extra || !projectId || !fileName) { addMissing("INVALID_IMAGE", key, `Invalid image reference: ${key}`); continue; }
    try { if (!await present(runtimePath(storagePath("images", projectId), fileName))) addMissing("MISSING_IMAGE", key, `Missing image: ${key}`); } catch { addMissing("INVALID_IMAGE", key, `Invalid image reference: ${key}`); }
  }
  for (const version of versions) {
    try {
      const directory = storagePath("datasets", version.storageKey);
      // Invalid imports may never have had a YAML. Still check the stored directory.
      const expected = version.status === "INVALID"
        ? await present(directory)
        : await present(runtimePath(directory, "training.yaml"))
          || await present(runtimePath(directory, "data.yaml"))
          || await present(runtimePath(directory, "data.yml"));
      if (!expected) addMissing("MISSING_DATASET", version.storageKey, `Missing dataset configuration: ${version.storageKey}`);
    } catch { addMissing("INVALID_DATASET", version.storageKey, `Invalid dataset reference: ${version.storageKey}`); }
  }
  for (const job of jobs) {
    let result;
    try { result = JSON.parse(job.artifactRefsJson ?? "{}").predictions?.images; }
    catch { continue; /* Legacy metadata without structured predictions. */ }
    if (!Array.isArray(result)) continue;
    for (const item of result) {
      if (typeof item?.annotatedKey !== "string") continue;
      const [id, folder, filename, extra] = item.annotatedKey.split("/");
      // Match the annotated-image route. storagePath accepts directories, not dotted filenames.
      if (id !== job.id || extra !== undefined || !/^[a-zA-Z0-9_-]{1,128}$/.test(folder ?? "") || !/^[a-zA-Z0-9_-]+\.png$/.test(filename ?? "")) continue;
      if (!await present(runtimePath(storagePath("analysis", id, folder), filename))) {
        addMissing("MISSING_RESULT", job.id, `Missing annotated result: ${job.id}`);
      }
    }
  }
  const potentialOrphans: string[] = [];
  for (const [area, known] of [["models", modelKeys], ["images", imageKeys]] as const) {
    const children = await readdir(runtimePath(root, area), { withFileTypes: true }).catch(() => []);
    for (const child of children) {
      if (!child.isDirectory()) continue;
      const files = await readdir(runtimePath(root, area, child.name), { withFileTypes: true }).catch(() => []);
      const presentFiles = files.filter((item) => item.isFile() && (area === "images" || !item.name.endsWith(".manifest.json"))).map((item) => `${child.name}/${item.name}`);
      potentialOrphans.push(...orphanCandidates(presentFiles, known).map((name) => `${area}/${name}`));
    }
  }
  return { areas, capacity, missing, missingEntries, potentialOrphans, dryRun: true, cleanupEnabled: false };
}
