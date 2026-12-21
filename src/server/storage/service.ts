import { mkdir } from "node:fs/promises";
import path from "node:path";
export const storageAreas = ["datasets", "images", "models", "training", "analysis", "reports", "tmp"] as const;
export type StorageArea = (typeof storageAreas)[number];
const storageRoot = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");
const safeSegment = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
function ensureSafeSegment(segment: string) { if (!safeSegment.test(segment)) throw new Error("Unsafe storage path segment."); return segment; }
export async function initializeStorage() { await Promise.all([storageRoot, ...storageAreas.map((area) => path.join(/* turbopackIgnore: true */ storageRoot, area))].map((directory) => mkdir(directory, { recursive: true }))); return storageRoot; }
export function storagePath(area: StorageArea, ...segments: string[]) { const target = path.resolve(/* turbopackIgnore: true */ storageRoot, area, ...segments.map(ensureSafeSegment)); const areaRoot = `${path.resolve(/* turbopackIgnore: true */ storageRoot, area)}${path.sep}`; if (!target.startsWith(areaRoot)) throw new Error("Storage path traversal blocked."); return target; }
export function generatedFileName(extension: string) { const normalized = extension.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12); return `${crypto.randomUUID()}${normalized ? `.${normalized}` : ""}`; }
