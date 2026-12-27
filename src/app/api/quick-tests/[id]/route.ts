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
    const body = await request.json().catch(() => ({})) as { manualLinks?: Array<{ imageId: string; detectionIndex: number; identifier?: string; recordId?: string; action?: string }> };
    const changes = body.manualLinks ?? [];
    if (!Array.isArray(changes) || changes.length > 100) return NextResponse.json({ code: "QUICK_TOO_MANY_LINKS", error: "Too many manual links." }, { status: 400 });
    const refs = JSON.parse(current.artifactRefsJson) as { predictions?: PredictionInput };
    const prepared = [];
    for (const change of changes) {
      const image = refs.predictions?.images.find((item) => item.imageId === change.imageId);
      if (!image || !Number.isInteger(change.detectionIndex) || change.detectionIndex < 0 || change.detectionIndex >= image.detections.length) return NextResponse.json({ code: "QUICK_DETECTION_UNAVAILABLE", error: "A selected detection is no longer available." }, { status: 400 });
      let link: { status: string; method: string | null; recordId: string | null; recordName: string | null; description: string | null; values: Record<string, unknown>; identifierEntered?: string | null };
      if (change.action === "unlink") link = { status: "unmatched", method: "manual", recordId: null, recordName: null, description: null, values: {} };
      else if (change.action === "refresh") { const view = await knowledgeForPredictions(current.projectId, config.modelId, { images: [image] }); link = view.links[`0:${change.detectionIndex + 1}`]; }
      else if (change.recordId) { const record = await db.knowledgeEntry.findFirst({ where: { id: change.recordId, projectId: current.projectId, archivedAt: null } }); if (!record) return NextResponse.json({ code: "QUICK_RECORD_UNAVAILABLE", error: "A linked record is unavailable in this project." }, { status: 400 }); link = { status: "manually-linked", method: "manual", recordId: record.id, recordName: record.name, description: record.description, values: parseValues(record.valuesJson) }; }
      else if (change.identifier && change.identifier.length <= 160) { link = await identifierMatch(current.projectId, change.identifier); link.identifierEntered = change.identifier.trim(); }
      else return NextResponse.json({ code: "QUICK_LINK_INVALID", error: "A manual link is invalid." }, { status: 400 });
      prepared.push({ change, link, classKey: String(image.detections[change.detectionIndex].classIndex) });
    }
    await snapshotPredictions(current.id);
    await db.$transaction([
      ...prepared.map(({ change, link, classKey }) => db.knowledgeDetectionLink.upsert({ where: { jobId_imageId_detectionIndex: { jobId: current.id, imageId: change.imageId, detectionIndex: change.detectionIndex } }, update: { status: link.status, method: link.method, recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, actorId: session.user.id, recordSnapshotJson: link.recordId ? JSON.stringify({ name: link.recordName, description: link.description, values: link.values }) : null, createdAt: new Date() }, create: { projectId: current.projectId, jobId: current.id, imageId: change.imageId, detectionIndex: change.detectionIndex, classKey, status: link.status, method: link.method, recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, actorId: session.user.id, recordSnapshotJson: link.recordId ? JSON.stringify({ name: link.recordName, description: link.description, values: link.values }) : null } })),
      db.job.update({ where: { id: current.id }, data: { configurationJson: JSON.stringify({ ...config, saved: true }) } }),
    ]);
  }
  return NextResponse.json({ saved: true, resultUrl: `/results/${current.id}` });
  } catch { console.error("Quick Test save failed", { category: "QUICK_SAVE_FAILED" }); return NextResponse.json({ code: "QUICK_SAVE_FAILED", error: "Could not save the Quick Test result. Try again." }, { status: 500 }); }
}
