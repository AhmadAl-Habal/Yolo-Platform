import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import { parse } from "yaml";
import { storagePath } from "@/server/storage/service";
import { resolveYoloSplitPaths } from "@/server/datasets/yolo";
import { yoloToPixels, type VisionBox, type VisionImage } from "@/lib/vision-viewer";

const imageFile = /\.(jpe?g|png|webp|bmp)$/i;
type Split = "train" | "val" | "test";
export type DatasetExplorerContext = { id: string; storageKey: string; classMappingJson: string };
function within(root: string, target: string) { return target.startsWith(`${root}${path.sep}`); }
export function validDatasetRelative(relative: string) { return !!relative && !relative.includes("\\") && !relative.startsWith("/") && !/^[a-zA-Z]:/.test(relative) && !relative.split("/").some((part) => part === ".." || part === "." || part === ""); }
export async function datasetRoot(version: DatasetExplorerContext) { return realpath(/* turbopackIgnore: true */ storagePath("datasets", version.storageKey)); }
export async function splitDirectories(version: DatasetExplorerContext) {
  const root = await datasetRoot(version);
  const yamlPath = await realpath(/* turbopackIgnore: true */ path.join(root, "data.yaml"));
  if (!within(root, yamlPath)) throw new Error("Dataset configuration is outside the dataset root.");
  const config = parse(await readFile(/* turbopackIgnore: true */ yamlPath, "utf8")) as Record<string, unknown>;
  const candidates = ["train/images", "images/train", "val/images", "images/val", "valid/images", "images/valid", "test/images", "images/test"];
  const files: string[] = [];
  for (const relative of candidates) {
    const directory = path.resolve(root, relative);
    try { if (!within(root, await realpath(/* turbopackIgnore: true */ directory))) continue; files.push(...(await readdir(/* turbopackIgnore: true */ directory)).filter((name) => imageFile.test(name)).map((name) => `${relative}/${name}`)); } catch { /* optional split */ }
  }
  const resolved = resolveYoloSplitPaths(config, files);
  if (resolved.issues.some((issue) => issue.level === "error")) throw new Error(resolved.issues.find((issue) => issue.level === "error")?.message ?? "Dataset split configuration is invalid.");
  return { root, directories: resolved.normalized };
}
export async function listDatasetImages(version: DatasetExplorerContext, split: Split, page: number, pageSize = 24, className?: string, colors: Record<string, string> = {}) {
  const { root, directories } = await splitDirectories(version);
  const relative = directories[split]; if (!relative) return { images: [] as VisionImage[], total: 0, page, pageSize };
  const directory = path.resolve(root, relative);
  if (!within(root, await realpath(/* turbopackIgnore: true */ directory))) throw new Error("Dataset image directory is outside the dataset root.");
  const mapping = JSON.parse(version.classMappingJson) as Array<{ index: number; name: string }>;
  const names = new Map(mapping.map((item) => [item.index, item.name]));
  const entries = (await readdir(/* turbopackIgnore: true */ directory)).filter((name) => imageFile.test(name)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const filtered: string[] = [];
  for (const name of entries) {
    if (!className) { filtered.push(name); continue; }
    const label = path.resolve(root, labelPath(`${relative}/${name}`));
    try { if (!within(root, await realpath(/* turbopackIgnore: true */ label))) continue; const text = await readFile(/* turbopackIgnore: true */ label, "utf8"); if (text.split(/\r?\n/).some((line) => names.get(Number(line.trim().split(/\s+/)[0])) === className)) filtered.push(name); } catch { /* no label */ }
  }
  const total = filtered.length;
  const images = await Promise.all(filtered.slice((page - 1) * pageSize, page * pageSize).map(async (name): Promise<VisionImage> => {
    const imagePath = path.resolve(directory, name);
    if (!within(root, await realpath(/* turbopackIgnore: true */ imagePath))) throw new Error("Dataset image path is outside the dataset root.");
    const bytes = await readFile(/* turbopackIgnore: true */ imagePath), dimensions = imageSize(bytes);
    if (!dimensions.width || !dimensions.height) throw new Error("Dataset image dimensions are unavailable.");
    const label = path.resolve(root, labelPath(`${relative}/${name}`));
    let lines: string[] = [];
    try { if (within(root, await realpath(/* turbopackIgnore: true */ label))) lines = (await readFile(/* turbopackIgnore: true */ label, "utf8")).split(/\r?\n/).filter(Boolean); } catch { /* negative image */ }
    const boxes: VisionBox[] = lines.flatMap((line, index) => {
      const values = line.trim().split(/\s+/).map(Number);
      if (values.length !== 5 || values.some((value) => !Number.isFinite(value))) return [];
      const [classIndex, x, y, width, height] = values;
      const classLabel = names.get(classIndex); if (!classLabel) return [];
      return [{ id: `${name}:${index + 1}`, classIndex, className: classLabel, color: colors[classLabel] ?? "#2563eb", xyxy: yoloToPixels(x, y, width, height, dimensions.width, dimensions.height) }];
    });
    return { id: `${relative}/${name}`, name, src: `/api/dataset-files/${version.id}?path=${encodeURIComponent(`${relative}/${name}`)}`, width: dimensions.width, height: dimensions.height, split: split === "val" ? "Validation" : split === "train" ? "Train" : "Test", boxes };
  }));
  return { images, total, page, pageSize };
}
export function labelPath(imageRelative: string) { return imageRelative.replace(/(^|\/)images(?=\/)/, "$1labels").replace(/\.[^.]+$/, ".txt"); }
export async function approvedDatasetImage(version: DatasetExplorerContext, relative: string) {
  if (!validDatasetRelative(relative)) return null;
  const { root, directories } = await splitDirectories(version);
  if (!Object.values(directories).some((prefix) => relative.startsWith(`${prefix}/`)) || !imageFile.test(relative)) return null;
  const target = path.resolve(root, relative);
  if (!within(root, target)) return null;
  try { if (!within(root, await realpath(/* turbopackIgnore: true */ target)) || !(await stat(/* turbopackIgnore: true */ target)).isFile()) return null; } catch { return null; }
  return target;
}
