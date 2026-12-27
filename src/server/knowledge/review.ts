import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/client";
import { identifierVariants, matchIdentifier, parseValues } from "@/lib/knowledge";
import type { KnowledgeDisplay, PredictionInput } from "@/server/knowledge/linking";

export type LinkChange = { imageId: string; detectionIndex: number; identifier?: string; recordId?: string; expectedRecordId?: string; action?: string };
export type ReviewedLink = Pick<KnowledgeDisplay, "status" | "method" | "recordId" | "recordName" | "description" | "values" | "identifierEntered" | "recordIdentifier">;

export function snapshotData(link: ReviewedLink, actorId: string | null) {
  return { status: link.status, method: link.method, recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, actorId,
    recordSnapshotJson: link.recordId ? JSON.stringify({ name: link.recordName, identifier: link.recordIdentifier, description: link.description, values: link.values }) : null };
}

/** Recheck the project, detection and reviewed record inside the write transaction. */
export async function saveReview(jobId: string, change: LinkChange, link: ReviewedLink, actorId: string | null) {
  return db.$transaction(async tx => {
    const job = await tx.job.findFirst({ where: { id: jobId, type: "ANALYSIS", state: "COMPLETED" } });
    if (!job) return null;
    const config = JSON.parse(job.configurationJson);
    if (config.quickTest && !config.saved) return null;
    const predictions: PredictionInput = JSON.parse(job.artifactRefsJson ?? "{}").predictions;
    const image = predictions?.images.find(item => item.imageId === change.imageId);
    const detection = image?.detections[change.detectionIndex];
    if (!detection) return null;
    const reviewed = await checkedReview(tx, job.projectId, image, change, link);
    if (!reviewed) return null;
    link = reviewed;
    const id = { jobId, imageId: change.imageId, detectionIndex: change.detectionIndex };
    const data = snapshotData(link, actorId);
    const saved = await tx.knowledgeDetectionLink.upsert({ where: { jobId_imageId_detectionIndex: id },
      update: { ...data, createdAt: new Date() }, create: { ...data, ...id, projectId: job.projectId, classKey: String(detection.classIndex) } });
    return { ...link, linkedAt: saved.createdAt.toISOString(), historical: true };
  });
}

export async function checkedReview(tx: Prisma.TransactionClient, projectId: string, image: PredictionInput["images"][number] | undefined, change: LinkChange, link: ReviewedLink) {
  if (link.recordId) {
    const record = await tx.knowledgeEntry.findFirst({ where: { projectId, id: link.recordId, archivedAt: null } });
    if (!record) return null;
    if (change.expectedRecordId) {
      const identifier = change.identifier ?? "";
      const records = await tx.knowledgeEntry.findMany({ where: { projectId, identifierKey: { in: identifierVariants(identifier) } } });
      const plate = image?.identifierObservations?.some(item => item.detectionIndex === change.detectionIndex);
      const match = matchIdentifier(records, identifier, plate);
      if (match.status !== "matched" || match.record?.id !== change.expectedRecordId || link.recordId !== change.expectedRecordId) return null;
    }
    link = { ...link, recordName: record.name, recordIdentifier: record.identifier, description: record.description, values: parseValues(record.valuesJson) };
  } else if (change.expectedRecordId) return null;
  return link;
}
