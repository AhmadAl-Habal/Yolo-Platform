import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { aiEngine } from "@/server/ai/client";
import { trainingConfigurationSchema } from "@/server/ai/contracts";
import { syncJob } from "@/server/ai/sync";
import { jobDisplayName } from "@/server/jobs/display-name";
import { modelDisplayName } from "@/lib/model-presentation";

const inputSchema = z.object({ projectId: z.string(), type: z.enum(["TRAINING", "ANALYSIS"]), name: z.string().optional(), datasetVersionId: z.string().optional(), modelId: z.string().optional(), imageIds: z.array(z.string()).optional(), configuration: z.record(z.string(), z.unknown()) });
const trainingNameSchema = z.string().trim().min(1, "Enter a training job name.").max(100, "Use at most 100 characters for the training job name.");
const analysisSchema = z.object({ confidence: z.number().min(0).max(1), iou: z.number().min(0).max(1), device: z.enum(["cpu", "cuda"]) });
function resultModelId(refs: string | null): string | null { try { const id = JSON.parse(refs ?? "{}").modelId; return typeof id === "string" ? id : null; } catch { return null; } }

async function session() { return auth.api.getSession({ headers: await headers() }); }

export async function GET(request: Request) {
  if (!await session()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const projectId = new URL(request.url).searchParams.get("projectId");
  const jobs = await db.job.findMany({ where: projectId ? { projectId } : {}, orderBy: { createdAt: "desc" }, take: 50 });
  const current = await Promise.all(jobs.map((job) => ["QUEUED", "RUNNING"].includes(job.state) || job.state === "FAILED" && !job.artifactRefsJson ? syncJob(job.id) : job));
  return NextResponse.json(current.map((job) => { if (!job) return null; const { artifactRefsJson: _refs, ...summary } = job; void _refs; return { ...summary, displayName: jobDisplayName(job), resultModelId: job.type === "TRAINING" ? resultModelId(job.artifactRefsJson) : null }; }));
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const input = inputSchema.parse(await request.json());
    const project = await db.project.findUnique({ where: { id: input.projectId } });
    if (!project || project.status !== "ACTIVE") return NextResponse.json({ error: "Active project not found" }, { status: 404 });
    if (input.type === "TRAINING") {
      const name = trainingNameSchema.parse(input.name);
      const dataset = await db.datasetVersion.findUnique({ where: { id: input.datasetVersionId ?? "" }, include: { dataset: true } });
      if (!dataset || dataset.dataset.projectId !== project.id || dataset.status !== "READY") throw new Error("Select a ready dataset from this project.");
      try { await aiEngine.validateDataset(dataset.storageKey); }
      catch (error) { const detail = error instanceof Error ? error.message : "Check that the image split folders exist inside this dataset."; throw new Error(/fetch failed|abort/i.test(detail) ? "Could not verify dataset image folders because the AI engine is unavailable. Start the engine and try again." : `Dataset is not ready for training: ${detail}`); }
      const configuration = trainingConfigurationSchema.parse(input.configuration);
      const job = await db.job.create({ data: { name, projectId: project.id, type: "TRAINING", state: "QUEUED", configurationJson: JSON.stringify({ ...configuration, datasetVersionId: dataset.id }) } });
      try { await aiEngine.submitTraining({ jobId: job.id, projectId: project.id, datasetVersionId: dataset.id, datasetKey: dataset.storageKey, configuration }); }
      catch (error) { await db.job.update({ where: { id: job.id }, data: { state: "FAILED", error: error instanceof Error ? error.message : "Engine unavailable", finishedAt: new Date() } }); throw error; }
      return NextResponse.json({ ...job, displayName: jobDisplayName(job) }, { status: 202 });
    }
    const model = await db.modelRecord.findUnique({ where: { id: input.modelId ?? "" } });
    if (!model || model.projectId !== project.id || model.status !== "VALIDATED" || !model.artifactKey) throw new Error("Select a validated model from this project.");
    const imageIds = input.imageIds ?? [];
    if (!imageIds.length || imageIds.length > 100) throw new Error("Select 1 to 100 images.");
    const images = await db.libraryImage.findMany({ where: { id: { in: imageIds }, projectId: project.id } });
    if (images.length !== new Set(imageIds).size) throw new Error("One or more images are unavailable in this project.");
    const configuration = analysisSchema.parse(input.configuration);
    const job = await db.job.create({ data: { name: `Analysis · ${modelDisplayName(model)}`.slice(0, 100), projectId: project.id, type: "ANALYSIS", state: "QUEUED", configurationJson: JSON.stringify({ ...configuration, modelId: model.id, imageIds }) } });
    try { await aiEngine.submitInference({ jobId: job.id, projectId: project.id, modelId: model.id, modelKey: model.artifactKey,
      imageIds: images.map((image) => image.id), imageKeys: images.map((image) => image.storageKey), ...configuration }); }
    catch (error) { await db.job.update({ where: { id: job.id }, data: { state: "FAILED", error: error instanceof Error ? error.message : "Engine unavailable", finishedAt: new Date() } }); throw error; }
    return NextResponse.json({ ...job, displayName: jobDisplayName(job) }, { status: 202 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid job" }, { status: 400 }); }
}
