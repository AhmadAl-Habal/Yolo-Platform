import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import { stringify } from "yaml";
import { db } from "@/server/db/client";
import { recordActivity } from "@/server/activity";
import { authorizedStoredFile, storagePath } from "@/server/storage/service";
import { validateYoloZip, type ValidationIssue } from "@/server/datasets/yolo";
import { nextClassColor, resolveClassColors } from "@/lib/class-colors";

export class DatasetArchiveError extends Error {
  constructor(public readonly issue: ValidationIssue) { super(issue.message); }
}

export class DuplicateDatasetArchive extends Error {}

export async function sameDatasetArchive(storageKey: string, upload: Buffer) {
  try {
    const file = await authorizedStoredFile("datasets", storageKey, "original-archive.zip");
    if ((await stat(file)).size !== upload.length) return false;
    let offset = 0;
    for await (const chunk of createReadStream(file)) {
      if (!upload.subarray(offset, offset + chunk.length).equals(chunk)) return false;
      offset += chunk.length;
    }
    return offset === upload.length;
  } catch (error) {
    // Older or externally registered versions may lack an original ZIP.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function importYoloDataset(projectId: string, name: string, archive: File, actorId?: string) {
  if (!archive.name.toLowerCase().endsWith(".zip")) throw new DatasetArchiveError({ level: "error", code: "INVALID_ARCHIVE", message: "Dataset upload must be a ZIP archive." });
  const buffer = Buffer.from(await archive.arrayBuffer()); const validation = validateYoloZip(buffer);
  const structuralErrors = new Set(["ARCHIVE_TOO_LARGE", "INVALID_ARCHIVE", "TOO_MANY_FILES", "UNSAFE_PATH", "DUPLICATE_PATH", "EXPANDED_TOO_LARGE"]);
  const unsafe = validation.issues.find((issue) => structuralErrors.has(issue.code));
  if (unsafe) throw new DatasetArchiveError(unsafe);
  const dataset = await db.dataset.upsert({ where: { projectId_name: { projectId, name } }, update: {}, create: { projectId, name } });
  const previous = await db.datasetVersion.findFirst({
    where: { datasetId: dataset.id, status: "READY" },
    orderBy: { version: "desc" }, select: { storageKey: true },
  });
  if (previous && await sameDatasetArchive(previous.storageKey, buffer)) throw new DuplicateDatasetArchive();
  const current = await db.datasetVersion.aggregate({ where: { datasetId: dataset.id }, _max: { version: true } }); const version = (current._max.version ?? 0) + 1;
  const storageKey = `${dataset.id}-${version}`; const root = storagePath("datasets", storageKey); await mkdir(root, { recursive: true });
  const zip = new AdmZip(buffer); for (const entry of zip.getEntries()) { if (entry.isDirectory || entry.entryName.includes("\\") || entry.entryName.startsWith("/") || entry.entryName.split("/").includes("..")) continue; const destination = path.resolve(root, entry.entryName); if (!destination.startsWith(`${root}${path.sep}`)) continue; await mkdir(path.dirname(destination), { recursive: true }); await writeFile(destination, entry.getData()); }
  // Keep the exact authorized upload separately from the extracted dataset.
  await writeFile(path.join(root, "original-archive.zip"), buffer);
  const classMapping = validation.names.map((name, index) => ({ index, name })); const status = validation.issues.some((issue) => issue.level === "error") ? "INVALID" : "READY";
  if (status === "READY") await writeFile(path.join(root, "training.yaml"), stringify({ ...validation.normalizedSplits, nc: validation.names.length, names: Object.fromEntries(validation.names.map((name, index) => [index, name])) }), "utf8");
  const created = await db.datasetVersion.create({ data: { datasetId: dataset.id, version, status, storageKey, originalFileName: archive.name, classMappingJson: JSON.stringify(classMapping), statisticsJson: JSON.stringify(validation.summary), validationJson: JSON.stringify(validation.issues) } });
  const existingClasses = await db.objectClass.findMany({ where: { projectId } });
  const usedColors = new Set(resolveClassColors(existingClasses).values());
  for (const entry of classMapping) {
    if (existingClasses.some((item) => item.displayName === entry.name)) continue;
    const color = nextClassColor(usedColors);
    await db.objectClass.upsert({ where: { projectId_displayName: { projectId, displayName: entry.name } }, update: {}, create: { projectId, stableKey: crypto.randomUUID(), displayName: entry.name, color } });
    usedColors.add(color);
  }
  await recordActivity("dataset.imported", `${name} v${version} (${status})`, projectId, actorId); return { dataset, version: created, validation };
}
