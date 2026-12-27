import AdmZip from "adm-zip";
import { imageSize } from "image-size";
import { parse } from "yaml";

const imageExtension = /\.(jpe?g|png|webp|bmp)$/i;
const maxArchiveBytes = 512 * 1024 * 1024;
const maxFiles = 20_000;
const maxExpandedBytes = 2 * 1024 * 1024 * 1024;
const maxEntryBytes = 64 * 1024 * 1024;
export type ValidationIssue = { level: "error" | "warning"; code: string; path?: string; message: string };
export type YoloSummary = { splitCounts: Record<string, number>; labelledImages: number; negativeImages: number; objectCount: number; perClass: Record<string, number>; previews: Array<{ image: string; boxes: Array<{ classId: number; x: number; y: number; width: number; height: number }> }> };

function safeEntry(name: string) {
  if (!name || name.includes("\\") || name.startsWith("/") || /[<>:"|?*\u0000-\u001f]/.test(name)) return false;
  return name.split("/").every((part) => part && part !== "." && part !== ".." && !/[. ]$/.test(part) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}
function namesFrom(value: unknown): string[] { if (Array.isArray(value)) return value.map(String); if (value && typeof value === "object") return Object.entries(value as Record<string, unknown>).sort(([a], [b]) => Number(a) - Number(b)).map(([, name]) => String(name)); return []; }
function splitFor(file: string) { const lowered = file.toLowerCase(); return ["train", "val", "valid", "test"].find((part) => lowered.includes(`/${part}/`) || lowered.startsWith(`${part}/`))?.replace("valid", "val") ?? "unassigned"; }

export function resolveYoloSplitPaths(config: Record<string, unknown>, fileNames: string[], yamlName = "data.yaml") {
  const issues: ValidationIssue[] = [];
  const normalized: Partial<Record<"train" | "val" | "test", string>> = {};
  if (yamlName !== "data.yaml") issues.push({ level: "error", code: "DATA_YAML_NOT_AT_ROOT", path: yamlName, message: "Place data.yaml at the dataset root beside the image split folders." });
  for (const split of ["train", "val", "test"] as const) {
    const value = config[split] ?? (split === "val" ? config.valid : undefined);
    if (value == null) {
      if (split !== "test") issues.push({ level: "error", code: "MISSING_SPLIT_CONFIG", path: split, message: `data.yaml must define the ${split} image split.` });
      continue;
    }
    if (typeof value !== "string" || !value.trim() || value.includes("\\") || value.includes(":") || value.startsWith("/")) {
      issues.push({ level: "error", code: "UNSAFE_CONFIG_PATH", path: split, message: `The ${split} split must use a relative image directory inside this dataset.` });
      continue;
    }
    let relative = value.trim().replace(/\/+$/, "");
    if (relative.startsWith("../")) relative = relative.slice(3);
    else if (relative.startsWith("./")) relative = relative.slice(2);
    const parts = relative.split("/");
    const allowed = split === "val" ? ["val", "valid"] : [split];
    if (parts.length !== 2 || !(allowed.includes(parts[0]) && parts[1] === "images" || parts[0] === "images" && allowed.includes(parts[1]))) {
      issues.push({ level: "error", code: "UNSAFE_CONFIG_PATH", path: split, message: `The ${split} split must use ${split}/images or images/${split} inside this dataset; external paths are blocked.` });
      continue;
    }
    if (!fileNames.some((file) => file.startsWith(`${relative}/`) && imageExtension.test(file))) {
      issues.push({ level: "error", code: "MISSING_SPLIT_DIRECTORY", path: split, message: `The ${split} split points to ${relative}, but that image directory is missing or empty in the archive.` });
      continue;
    }
    normalized[split] = relative;
  }
  if (normalized.train && normalized.val && normalized.train === normalized.val) issues.push({ level: "error", code: "DUPLICATE_SPLIT_PATH", message: "Training and validation must use different image directories." });
  return { issues, normalized };
}

export function validateYoloZip(buffer: Buffer) {
  const issues: ValidationIssue[] = [];
  if (buffer.byteLength > maxArchiveBytes) return { issues: [{ level: "error" as const, code: "ARCHIVE_TOO_LARGE", message: "Archive exceeds the 512 MB upload limit." }], names: [], summary: emptySummary(), normalizedSplits: {} };
  let zip: AdmZip;
  try { zip = new AdmZip(buffer); } catch { return { issues: [{ level: "error" as const, code: "INVALID_ARCHIVE", message: "The upload is not a readable ZIP archive." }], names: [], summary: emptySummary(), normalizedSplits: {} }; }
  let entries: ReturnType<AdmZip["getEntries"]>;
  try { entries = zip.getEntries().filter((entry) => !entry.isDirectory); }
  catch { return { issues: [{ level: "error" as const, code: "INVALID_ARCHIVE", message: "The upload is not a readable ZIP archive." }], names: [], summary: emptySummary(), normalizedSplits: {} }; }
  if (entries.length > maxFiles) issues.push({ level: "error", code: "TOO_MANY_FILES", message: "Archive contains too many files." });
  for (const entry of entries) if (!safeEntry(entry.entryName)) issues.push({ level: "error", code: "UNSAFE_PATH", path: entry.entryName, message: "Archive entry has an unsafe path." });
  if (new Set(entries.map((entry) => entry.entryName.toLowerCase())).size !== entries.length) issues.push({ level: "error", code: "DUPLICATE_PATH", message: "Archive contains duplicate or case-colliding filenames." });
  if (entries.some((entry) => !Number.isSafeInteger(entry.header.size) || entry.header.size < 0 || entry.header.size > maxEntryBytes) || entries.reduce((sum, entry) => sum + entry.header.size, 0) > maxExpandedBytes) issues.push({ level: "error", code: "EXPANDED_TOO_LARGE", message: "Archive contents exceed the safe extraction size limit." });
  if (issues.length) return { issues, names: [], summary: emptySummary(), normalizedSplits: {} };
  const yamlEntry = entries.find((entry) => /(^|\/)data\.ya?ml$/i.test(entry.entryName));
  if (!yamlEntry) return { issues: [...issues, { level: "error" as const, code: "MISSING_DATA_YAML", message: "data.yaml was not found." }], names: [], summary: emptySummary(), normalizedSplits: {} };
  let config: Record<string, unknown> = {};
  try { const parsed = parse(yamlEntry.getData().toString("utf8")); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not a mapping"); config = parsed as Record<string, unknown>; } catch { issues.push({ level: "error", code: "INVALID_DATA_YAML", path: yamlEntry.entryName, message: "data.yaml is not a valid YAML mapping." }); }
  const splits = resolveYoloSplitPaths(config, entries.map((entry) => entry.entryName), yamlEntry.entryName);
  issues.push(...splits.issues);
  const names = namesFrom(config.names);
  if (!names.length) issues.push({ level: "error", code: "MISSING_CLASS_NAMES", message: "data.yaml must define at least one class name." });
  if (typeof config.nc === "number" && config.nc !== names.length) issues.push({ level: "error", code: "CLASS_COUNT_MISMATCH", message: "nc does not match the number of class names." });
  const images = entries.filter((entry) => imageExtension.test(entry.entryName));
  const labels = new Map(entries.filter((entry) => /\.txt$/i.test(entry.entryName)).map((entry) => [entry.entryName.replace(/(^|\/)labels\//, "$1images/").replace(/\.txt$/i, ""), entry]));
  const summary = emptySummary();
  for (const image of images) {
    const key = image.entryName.replace(/\.[^.]+$/, ""); const split = splitFor(image.entryName); summary.splitCounts[split] = (summary.splitCounts[split] ?? 0) + 1;
    try { imageSize(image.getData()); } catch { issues.push({ level: "error", code: "CORRUPTED_IMAGE", path: image.entryName, message: "Image data could not be read." }); continue; }
    const label = labels.get(key); const boxes: YoloSummary["previews"][number]["boxes"] = [];
    if (!label) { issues.push({ level: "warning", code: "MISSING_LABEL", path: image.entryName, message: "Image has no label file and is treated as a negative example." }); summary.negativeImages++; } else {
      const lines = label.getData().toString("utf8").split(/\r?\n/).filter(Boolean); if (!lines.length) summary.negativeImages++;
      for (const [index, line] of lines.entries()) { const parts = line.trim().split(/\s+/).map(Number); if (parts.length !== 5 || parts.some((value) => !Number.isFinite(value))) { issues.push({ level: "error", code: "MALFORMED_ANNOTATION", path: `${label.entryName}:${index + 1}`, message: "Annotation must contain five numeric values." }); continue; }
        const [classId, x, y, width, height] = parts; if (!Number.isInteger(classId) || classId < 0 || classId >= names.length) { issues.push({ level: "error", code: "INVALID_CLASS_ID", path: label.entryName, message: "Annotation references an unknown class." }); continue; }
        if ([x, y, width, height].some((value) => value < 0 || value > 1) || x - width / 2 < 0 || x + width / 2 > 1 || y - height / 2 < 0 || y + height / 2 > 1) { issues.push({ level: "error", code: "INVALID_BOX", path: label.entryName, message: "Bounding box is not normalized or extends beyond image boundaries." }); continue; }
        summary.objectCount++; summary.perClass[names[classId]] = (summary.perClass[names[classId]] ?? 0) + 1; boxes.push({ classId, x, y, width, height });
      }
    }
    if (boxes.length > 0) summary.labelledImages++;
    if (summary.previews.length < 12) summary.previews.push({ image: image.entryName, boxes });
  }
  if (!images.length) issues.push({ level: "error", code: "NO_IMAGES", message: "No supported images were found." });
  if (!summary.splitCounts.train || !summary.splitCounts.val) issues.push({ level: "error", code: "MISSING_SPLIT", message: "Train and validation image splits are required." });
  return { issues, names, summary, normalizedSplits: splits.normalized };
}
function emptySummary(): YoloSummary { return { splitCounts: {}, labelledImages: 0, negativeImages: 0, objectCount: 0, perClass: {}, previews: [] }; }
