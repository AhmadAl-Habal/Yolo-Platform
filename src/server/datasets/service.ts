import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { stringify } from "yaml";
import { db } from "@/server/db/client";
import { authorizedStoredFile, storagePath } from "@/server/storage/service";
import { DatasetArchiveError, openYoloZip } from "@/server/datasets/yolo";
import { nextClassColor, resolveClassColors } from "@/lib/class-colors";

export { DatasetArchiveError };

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
  const buffer = Buffer.from(await archive.arrayBuffer());
  const { files, validation } = openYoloZip(buffer);
  const previous = await db.datasetVersion.findFirst({
    where: { dataset: { projectId, name }, status: "READY" },
    orderBy: { version: "desc" }, select: { storageKey: true },
  });
  if (previous && await sameDatasetArchive(previous.storageKey, buffer)) throw new DuplicateDatasetArchive();

  const classMapping = validation.names.map((name, index) => ({ index, name }));
  const status = validation.issues.some(issue => issue.level === "error") ? "INVALID" : "READY";
  // Reserve a new directory exclusively. Publish its key only after extraction succeeds.
  const storageKey = `import-${crypto.randomUUID()}`;
  const root = storagePath("datasets", storageKey);
  await mkdir(path.dirname(root), { recursive: true });
  await mkdir(root);
  try {
    const folders = new Set<string>();
    for (const entry of files) {
      const destination = path.resolve(root, entry.entryName);
      if (!destination.startsWith(root + path.sep)) throw new DatasetArchiveError({ level: "error", code: "UNSAFE_PATH", message: "Unsafe ZIP path." });
      const parent = path.dirname(destination);
      if (!folders.has(parent)) {
        await mkdir(parent, { recursive: true });
        folders.add(parent);
      }
      await writeFile(destination, entry.getData(), { flag: "wx" });
    }
    await writeFile(path.join(root, "original-archive.zip"), buffer, { flag: "wx" });
    if (status === "READY") await writeFile(path.join(root, "training.yaml"), stringify({
      ...validation.normalizedSplits, nc: validation.names.length,
      names: Object.fromEntries(validation.names.map((name, index) => [index, name])),
    }), { flag: "wx" });

    return await db.$transaction(async tx => {
      const dataset = await tx.dataset.upsert({ where: { projectId_name: { projectId, name } }, update: {}, create: { projectId, name } });
      const current = await tx.datasetVersion.aggregate({ where: { datasetId: dataset.id }, _max: { version: true } });
      const version = (current._max.version ?? 0) + 1;
      const created = await tx.datasetVersion.create({ data: { datasetId: dataset.id, version, status, storageKey, originalFileName: archive.name,
        classMappingJson: JSON.stringify(classMapping), statisticsJson: JSON.stringify(validation.summary), validationJson: JSON.stringify(validation.issues) } });
      const existingClasses = await tx.objectClass.findMany({ where: { projectId } });
      const usedColors = new Set(resolveClassColors(existingClasses).values());
      for (const entry of classMapping) {
        if (existingClasses.some(item => item.displayName === entry.name)) continue;
        const color = nextClassColor(usedColors);
        await tx.objectClass.upsert({ where: { projectId_displayName: { projectId, displayName: entry.name } }, update: {},
          create: { projectId, stableKey: crypto.randomUUID(), displayName: entry.name, color } });
        usedColors.add(color);
      }
      await tx.activity.create({ data: { action: "dataset.imported", detail: `${name} v${version} (${status})`, projectId, actorId } });
      return { dataset, version: created, validation };
    });
  } catch (error) {
    await rm(root, { recursive: true, force: true }).catch(() => console.error("Dataset import cleanup failed", { storageKey }));
    throw error;
  }
}
