import { rm } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
import { quickTestConfig, shouldCleanupQuickTest } from "@/server/quick-test";

const terminal = ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"];
export async function cleanupAbandonedQuickTests(now = new Date()) {
  const before = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const candidates = await db.job.findMany({ where: { type: "ANALYSIS", configurationJson: { contains: '"quickTest":true' }, createdAt: { lt: before }, state: { in: terminal } }, take: 30 });
  let removed = 0;
  for (const candidate of candidates) {
    // Recheck inside the transaction so an explicitly saved result always wins over cleanup.
    const files = await db.$transaction(async (transaction) => {
      const job = await transaction.job.findUnique({ where: { id: candidate.id } });
      if (!job || !shouldCleanupQuickTest(job.configurationJson, job.state, job.createdAt, now)) return null;
      // A worker may publish COMPLETED just before closing its Windows log handle.
      // Keep the database record intact and retry later if that directory is still busy.
      const engineJobDirectory = storagePath("engine-jobs", job.id);
      try { await rm(engineJobDirectory, { recursive: true, force: true }); } catch { return null; }
      const config = quickTestConfig(job.configurationJson)!;
      let imageFile: string | null = null;
      if (config.temporaryImageId) {
        const image = await transaction.libraryImage.findFirst({ where: { id: config.temporaryImageId, projectId: job.projectId } });
        const other = await transaction.job.findFirst({ where: { id: { not: job.id }, projectId: job.projectId, configurationJson: { contains: config.temporaryImageId } } });
        if (image && !other) {
          const fileName = path.basename(image.storageKey);
          if (image.storageKey === `${job.projectId}/${fileName}` && !await transaction.libraryImage.count({ where: { storageKey: image.storageKey, id: { not: image.id } } })) imageFile = path.join(storagePath("images", job.projectId), fileName);
          await transaction.libraryImage.delete({ where: { id: image.id } });
        }
      }
      await transaction.job.delete({ where: { id: job.id } });
      return { imageFile, analysisDirectory: storagePath("analysis", job.id) };
    });
    if (!files) continue;
    if (files.imageFile) await rm(files.imageFile, { force: true });
    await rm(files.analysisDirectory, { recursive: true, force: true });
    removed++;
  }
  return removed;
}
