import { checkedReview, snapshotData, type LinkChange, type ReviewedLink } from "@/server/knowledge/review";
import { headers } from "next/headers";
import { publicJobError } from "@/server/ai/public-job-error";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { syncJob } from "@/server/ai/sync";
import { quickTestConfig } from "@/server/quick-test";
import { classColorsByName } from "@/lib/class-colors";
import { identifierMatch, knowledgeForPredictions, modelClassColors, snapshotPredictions, type PredictionInput } from "@/server/knowledge/linking";
import { parseValues } from "@/lib/knowledge";

class ReviewConflict extends Error {}

type Context = { params: Promise<{ id: string }> };
async function find(id: string) { const job = await db.job.findUnique({ where: { id } }); return job && quickTestConfig(job.configurationJson) ? job : null; }
export async function GET(_: Request, context: Context) {
  try {
  if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ code: "AUTH_REQUIRED", error: "Sign in to continue." }, { status: 401 });
  const job = await find((await context.params).id);
  if (!job) return NextResponse.json({ code: "QUICK_NOT_FOUND", error: "Quick test not found." }, { status: 404 });
  const current = await syncJob(job.id);
  if (!current) return NextResponse.json({ code: "QUICK_NOT_FOUND", error: "Quick test not found." }, { status: 404 });
  const config = quickTestConfig(current.configurationJson)!;
  const image = await db.libraryImage.findFirst({ where: { id: config.imageIds[0], projectId: current.projectId }, include: { source: true, batch: true } });
  const classes = await db.objectClass.findMany({ where: { projectId: current.projectId } });
  let predictions: unknown = null;
  try { predictions = JSON.parse(current.artifactRefsJson ?? "{}").predictions ?? null; } catch { /* unavailable */ }
  const knowledge = predictions && config.modelId ? await knowledgeForPredictions(current.projectId, config.modelId, predictions as PredictionInput, config.saved ? current.id : undefined) : null;
  return NextResponse.json({ id: current.id, state: current.state, error: publicJobError(current.error), progress: current.progress, engineDisconnected: current.engineDisconnected, saved: config.saved, predictions, knowledge, imageInfo: image ? { [image.id]: { fileName: image.fileName, source: image.source?.name, batch: image.batch?.name } } : {}, classColors: { ...classColorsByName(classes), ...(config.modelId ? await modelClassColors(current.projectId, config.modelId) : {}) } });
  } catch { console.error("Quick Test polling failed", { category: "QUICK_POLL_FAILED" }); return NextResponse.json({ code: "QUICK_POLL_FAILED", error: "Could not load the Quick Test status. Try again." }, { status: 500 }); }
}
export async function PATCH(request: Request, context: Context) {
  try {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ code: "AUTH_REQUIRED", error: "Sign in to continue." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return NextResponse.json({ code: "ORIGIN_UNTRUSTED", error: "This site origin is not trusted." }, { status: 403 });
  const job = await find((await context.params).id);
  if (!job) return NextResponse.json({ code: "QUICK_NOT_FOUND", error: "Quick test not found." }, { status: 404 });
  const current = await syncJob(job.id);
  if (!current || current.state !== "COMPLETED" || !current.artifactRefsJson) return NextResponse.json({ code: "QUICK_NOT_COMPLETED", error: "Wait for a successful result before saving." }, { status: 409 });
  const config = quickTestConfig(current.configurationJson)!;
  if (!config.saved) {
    const body = await request.json().catch(() => null) as { manualLinks?: LinkChange[] } | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ code: "QUICK_LINK_INVALID" }, { status: 400 });
    const changes = body.manualLinks ?? [];
    if (!Array.isArray(changes) || changes.length > 100) return NextResponse.json({ code: "QUICK_TOO_MANY_LINKS", error: "Too many manual links." }, { status: 400 });
    const refs = JSON.parse(current.artifactRefsJson) as { predictions?: PredictionInput };
    const prepared: { change: LinkChange; link: ReviewedLink; classKey: string }[] = [];
    for (const change of changes) {
      if (!change || typeof change.imageId !== "string") return NextResponse.json({ code: "QUICK_LINK_INVALID" }, { status: 400 });
      const image = refs.predictions?.images.find((item) => item.imageId === change.imageId);
      if (!image || !Number.isInteger(change.detectionIndex) || change.detectionIndex < 0 || change.detectionIndex >= image.detections.length) return NextResponse.json({ code: "QUICK_DETECTION_UNAVAILABLE", error: "A selected detection is no longer available." }, { status: 400 });
      let link: ReviewedLink;
      if (change.action === "unlink") link = { status: "unmatched", method: "manual", recordId: null, recordName: null, description: null, values: {} };
      else if (change.action === "refresh") { const view = await knowledgeForPredictions(current.projectId, config.modelId, { images: [image] }); link = view.links[`0:${change.detectionIndex + 1}`]; }
      else if (change.recordId) { const record = await db.knowledgeEntry.findFirst({ where: { id: change.recordId, projectId: current.projectId, archivedAt: null } }); if (!record) return NextResponse.json({ code: "QUICK_RECORD_UNAVAILABLE", error: "A linked record is unavailable in this project." }, { status: 400 }); link = { status: "manually-linked", method: "manual", recordId: record.id, recordIdentifier: record.identifier, recordName: record.name, description: record.description, values: parseValues(record.valuesJson) }; }
      else if (typeof change.identifier === "string" && change.identifier.trim() && change.identifier.length <= 160) {
        link = await identifierMatch(current.projectId, change.identifier, image.identifierObservations?.some(item => item.detectionIndex === change.detectionIndex)); link.identifierEntered = change.identifier.trim(); }
      else return NextResponse.json({ code: "QUICK_LINK_INVALID", error: "A manual link is invalid." }, { status: 400 });
      if (change.expectedRecordId && link.recordId !== change.expectedRecordId)
        return NextResponse.json({ code: "QUICK_RECORD_UNAVAILABLE" }, { status: 409 });
      prepared.push({ change, link, classKey: String(image.detections[change.detectionIndex].classIndex) });
    }
    await snapshotPredictions(current.id);
    await db.$transaction(async tx => {
      const updated = await tx.job.updateMany({ where: { id: current.id, configurationJson: current.configurationJson, artifactRefsJson: current.artifactRefsJson }, data: { configurationJson: JSON.stringify({ ...config, saved: true }) } });
      if (!updated.count) {
        const latest = await tx.job.findUnique({ where: { id: current.id } });
        if (latest && quickTestConfig(latest.configurationJson)?.saved) return;
        throw new Error("Concurrent review");
      }
      for (const { change, link, classKey } of prepared) {
        const key = { jobId: current.id, imageId: change.imageId, detectionIndex: change.detectionIndex };
        const image = refs.predictions?.images.find(item => item.imageId === change.imageId);
        const checked = await checkedReview(tx, current.projectId, image, change, link);
        if (!checked) throw new ReviewConflict();
        const data = snapshotData(checked, session.user.id);
        await tx.knowledgeDetectionLink.upsert({ where: { jobId_imageId_detectionIndex: key },
          update: { ...data, createdAt: new Date() }, create: { ...data, ...key, classKey, projectId: current.projectId } });
      }
    });
  }
  return NextResponse.json({ saved: true, resultUrl: `/results/${current.id}` });
  } catch (error) {
    if (error instanceof ReviewConflict) return NextResponse.json({ code: "QUICK_RECORD_UNAVAILABLE" }, { status: 409 });
    console.error("Quick Test save failed", { category: "QUICK_SAVE_FAILED" }); return NextResponse.json({ code: "QUICK_SAVE_FAILED", error: "Could not save the Quick Test result. Try again." }, { status: 500 }); }
}
