import { mkdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
export const storageAreas = ["datasets", "images", "models", "runs", "training", "analysis", "engine-jobs", "reports", "tmp"] as const;
export type StorageArea = (typeof storageAreas)[number];
const storageRoot = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");
const safeSegment = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
function ensureSafeSegment(segment: string) { if (!safeSegment.test(segment)) throw new Error("Unsafe storage path segment."); return segment; }
export async function initializeStorage() { await Promise.all([storageRoot, ...storageAreas.map((area) => path.join(/* turbopackIgnore: true */ storageRoot, area))].map((directory) => mkdir(directory, { recursive: true }))); return storageRoot; }
export function storagePath(area: StorageArea, ...segments: string[]) { const target = path.resolve(/* turbopackIgnore: true */ storageRoot, area, ...segments.map(ensureSafeSegment)); const areaRoot = `${path.resolve(/* turbopackIgnore: true */ storageRoot, area)}${path.sep}`; if (!target.startsWith(areaRoot)) throw new Error("Storage path traversal blocked."); return target; }
export async function authorizedStoredFile(area: StorageArea, parent: string, fileName: string) {
  const root = storagePath(area, parent);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,255}$/.test(fileName) || fileName === "..") throw new Error("Unsafe stored filename.");
  const target = path.resolve(/* turbopackIgnore: true */ root, fileName);
  if (!target.startsWith(`${root}${path.sep}`)) throw new Error("Stored file path traversal blocked.");
  const [realRoot, realTarget] = await Promise.all([realpath(/* turbopackIgnore: true */ root), realpath(/* turbopackIgnore: true */ target)]);
  if (!realTarget.startsWith(`${realRoot}${path.sep}`) || !(await stat(/* turbopackIgnore: true */ realTarget)).isFile()) throw new Error("Stored file is outside its authorized directory.");
  return realTarget;
}
export function generatedFileName(extension: string) { const normalized = extension.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12); return `${crypto.randomUUID()}${normalized ? `.${normalized}` : ""}`; }
