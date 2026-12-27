import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { identifierMatch, knowledgeForPredictions, type PredictionInput } from "@/server/knowledge/linking";
import { isTemporaryQuickTest } from "@/server/quick-test";
import { parseValues } from "@/lib/knowledge";

export async function POST(request: Request) {
  try {
    const access = await managementAccess(request, true); if (access.error) return access.error;
    const body = await request.json().catch(() => null) as { jobId?: string; imageId?: string; detectionIndex?: number; identifier?: string; recordId?: string; action?: string } | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ code: "INVALID_REQUEST", error: "The request is invalid." }, { status: 400 });
    const job = await db.job.findUnique({ where: { id: body.jobId ?? "" } });
    if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED") return NextResponse.json({ code: "RESULT_NOT_FOUND", error: "Completed analysis result not found." }, { status: 404 });
    const refs = JSON.parse(job.artifactRefsJson ?? "{}") as { predictions?: PredictionInput };
    const image = refs.predictions?.images.find((item) => item.imageId === body.imageId);
    const index = body.detectionIndex;
    if (!image || !Number.isInteger(index) || index! < 0 || index! >= image.detections.length) return NextResponse.json({ code: "DETECTION_INVALID", error: "Choose a detection in this result." }, { status: 400 });
    const config = JSON.parse(job.configurationJson) as { modelId?: string };
    if (!config.modelId) return NextResponse.json({ code: "MODEL_MAPPING_MISSING", error: "The result has no model mapping." }, { status: 422 });
    const temporary = isTemporaryQuickTest(job.configurationJson);
    let link: { status: string; method: string | null; recordId: string | null; recordName: string | null; description: string | null; values: Record<string, unknown>; identifierEntered?: string | null };
    if (body.action === "unlink") link = { status: "unmatched", method: "manual", recordId: null, recordName: null, description: null, values: {} };
    else if (body.action === "refresh") {
      const imageIndex = refs.predictions!.images.indexOf(image);
      const view = await knowledgeForPredictions(job.projectId, config.modelId, { images: [image] }, undefined, !temporary);
      link = view.links[`0:${index! + 1}`];
      if (imageIndex < 0) return NextResponse.json({ code: "IMAGE_NOT_FOUND", error: "Image not found." }, { status: 404 });
    } else if (body.recordId) {
      const record = await db.knowledgeEntry.findFirst({ where: { id: body.recordId, projectId: job.projectId } });
      if (!record || record.archivedAt) return NextResponse.json({ code: "RECORD_INACTIVE", error: "Choose an active record in this project." }, { status: 400 });
      link = { status: "manually-linked", method: "manual", recordId: record.id, recordName: record.name, description: record.description, values: parseValues(record.valuesJson) };
    } else if (typeof body.identifier === "string" && body.identifier.trim() && body.identifier.length <= 160) {
      link = await identifierMatch(job.projectId, body.identifier);
      link.identifierEntered = body.identifier.trim();
    } else return NextResponse.json({ code: "IDENTIFIER_REQUIRED", error: "Enter an identifier or choose a record." }, { status: 400 });
    if (temporary) return NextResponse.json({ link: { ...link, historical: false }, previewOnly: true });
    const saved = await db.knowledgeDetectionLink.upsert({ where: { jobId_imageId_detectionIndex: { jobId: job.id, imageId: body.imageId!, detectionIndex: index! } }, update: {
      status: link.status, method: link.method, recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, actorId: access.session!.user.id,
      recordSnapshotJson: link.recordId ? JSON.stringify({ name: link.recordName, description: link.description, values: link.values }) : null,
      createdAt: new Date(),
    }, create: { projectId: job.projectId, jobId: job.id, imageId: body.imageId!, detectionIndex: index!, classKey: String(image.detections[index!].classIndex),
      status: link.status, method: link.method, recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, actorId: access.session!.user.id,
      recordSnapshotJson: link.recordId ? JSON.stringify({ name: link.recordName, description: link.description, values: link.values }) : null } });
    return NextResponse.json({ link: { ...link, linkedAt: saved.createdAt.toISOString(), historical: true } });
  } catch { console.error("Knowledge link failed", { category: "KNOWLEDGE_LINK_FAILED" }); return NextResponse.json({ code: "KNOWLEDGE_LINK_FAILED", error: "Could not link this detection. Try again." }, { status: 500 }); }
}
