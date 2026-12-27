import { inferenceDefaults } from "@/lib/inference-defaults";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { aiEngine, submissionErrorCode, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { safePreflight } from "@/server/ai/safe-preflight";
import { prepareTraining, TrainingPreparationError } from "@/server/training/prepare";
import { publicJobError, publicEngineJob } from "@/server/ai/public-job-error";
import { syncJob } from "@/server/ai/sync";
import { jobDisplayName } from "@/server/jobs/display-name";
import { modelDisplayName } from "@/lib/model-presentation";
import { isTemporaryQuickTest } from "@/server/quick-test";
import { verifyTrustedModel } from "@/server/models/readiness";
import { validateIdentifierConfig } from "@/server/identifier-config";

class JobValidationError extends Error { constructor(public code: string, message: string) { super(message); } }
const inputSchema = z.object({ projectId: z.string(), type: z.enum(["TRAINING", "ANALYSIS"]), name: z.string().optional(), datasetVersionId: z.string().optional(), sourceModelId: z.string().optional(), resumeJobId: z.string().optional(), modelId: z.string().optional(), imageIds: z.array(z.string()).optional(), configuration: z.record(z.string(), z.unknown()) });
const trainingNameSchema = z.string().trim().min(1, "Enter a training job name.").max(100, "Use at most 100 characters for the training job name.");
const analysisSchema = z.object({ confidence: z.number().min(0).max(1).default(inferenceDefaults.confidence), iou: z.number().min(0).max(1).default(inferenceDefaults.iou), device: z.enum(["cpu", "cuda"]) });
function resultModelId(refs: string | null): string | null { try { const id = JSON.parse(refs ?? "{}").modelId; return typeof id === "string" ? id : null; } catch { return null; } }

async function session() { return auth.api.getSession({ headers: await headers() }); }

export async function GET(request: Request) {
  if (!await session()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const projectId = new URL(request.url).searchParams.get("projectId");
  const jobs = (await db.job.findMany({ where: projectId ? { projectId } : {}, orderBy: { createdAt: "desc" }, take: 100 })).filter((job) => !isTemporaryQuickTest(job.configurationJson)).slice(0, 50);
  const current = await Promise.all(jobs.map((job) => ["QUEUED", "RUNNING"].includes(job.state) || job.state === "FAILED" && !job.artifactRefsJson ? syncJob(job.id) : job));
  return NextResponse.json(current.map((job) => { if (!job) return null; const { artifactRefsJson: _refs, ...summary } = job; void _refs; return { ...summary, error: publicJobError(job.error), errorCode: submissionErrorCode(job.error), ...("engine" in job && job.engine ? { engine: publicEngineJob(job.engine) } : {}), displayName: jobDisplayName(job), resultModelId: job.type === "TRAINING" ? resultModelId(job.artifactRefsJson) : null }; }));
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  try {
    const input = inputSchema.parse(await request.json());
    const project = await db.project.findUnique({ where: { id: input.projectId } });
    if (!project || project.status !== "ACTIVE") return NextResponse.json({ code: "PROJECT_UNAVAILABLE", error: "Active project not found" }, { status: 404 });
    if (input.type === "TRAINING") {
      const parsedName = trainingNameSchema.safeParse(input.name);
      if (!parsedName.success) throw new JobValidationError("JOB_NAME_INVALID", "Enter a training job name of 1–100 characters.");
      const name = parsedName.data;
      const prepared = await prepareTraining({ projectId: project.id, datasetVersionId: input.datasetVersionId ?? "", sourceModelId: input.sourceModelId,
        resumeJobId: input.resumeJobId, configuration: input.configuration });
      if (!prepared.preflight.ready) return NextResponse.json({ code: "PREFLIGHT_BLOCKED", preflight: safePreflight(prepared.preflight), error: "Training preflight failed. Review the preflight results." }, { status: 422 });
      const { dataset, configuration } = prepared;
      const checks = safePreflight(prepared.preflight);
      const job = await db.job.create({ data: { name, projectId: project.id, type: "TRAINING", state: "QUEUED", configurationJson: JSON.stringify({ ...configuration, datasetVersionId: dataset.id,
        sourceModelId: prepared.sourceModelId, resumeJobId: prepared.resumeJobId, preflightWarnings: checks.warnings, preflightWarningCodes: checks.warningCodes }) } });
      try { await aiEngine.submitTraining({ jobId: job.id, projectId: project.id, datasetVersionId: dataset.id, datasetKey: dataset.storageKey, configuration }); }
      catch (error) { await db.job.update({ where: { id: job.id }, data: { state: "FAILED", error: error instanceof EngineError ? `${error.code}: ${error.message}` : error instanceof Error ? error.message : "Engine unavailable", finishedAt: new Date() } }); throw error; }
      return NextResponse.json({ ...job, displayName: jobDisplayName(job) }, { status: 202 });
    }
    const model = await db.modelRecord.findUnique({ where: { id: input.modelId ?? "" } });
    if (!model || model.projectId !== project.id || model.archivedAt || model.status !== "VALIDATED" || !model.artifactKey) throw new JobValidationError("MODEL_UNAVAILABLE", "Select a validated, active model from this project.");
    const readiness = await verifyTrustedModel(model);
    if (!readiness.ready) throw new JobValidationError(readiness.code, readiness.detail);
    const imageIds = input.imageIds ?? [];
    if (!imageIds.length || imageIds.length > 100) throw new JobValidationError("IMAGE_COUNT_INVALID", "Select 1 to 100 images.");
    if (new Set(imageIds).size !== imageIds.length) throw new JobValidationError("DUPLICATE_IMAGES", "Select each image only once.");
    const images = await db.libraryImage.findMany({ where: { id: { in: imageIds }, projectId: project.id, archivedAt: null } });
    const keys = new Map(images.map((image) => [image.id, image.storageKey]));
    const imageKeys = imageIds.map((id) => {
      const key = keys.get(id);
      if (!key) throw new JobValidationError("IMAGES_UNAVAILABLE", "One or more images are unavailable in this project.");
      return key;
    });
    let identifierConfig;
    try { identifierConfig = validateIdentifierConfig(input.configuration.identifierConfig, model.classMappingJson); }
    catch { throw new JobValidationError("QUICK_IDENTIFIER_INVALID", "Choose distinct plate and vehicle classes from this model."); }
    const configuration = { ...analysisSchema.parse(input.configuration), identifierConfig };
    const job = await db.job.create({ data: { name: `Prediction · ${modelDisplayName(model)}`.slice(0, 100), projectId: project.id, type: "ANALYSIS", state: "QUEUED", configurationJson: JSON.stringify({ ...configuration, modelId: model.id, imageIds }) } });
    try { await aiEngine.submitInference({ jobId: job.id, projectId: project.id, modelId: model.id, modelKey: model.artifactKey,
      imageIds, imageKeys, ...configuration }); }
    catch (error) { await db.job.update({ where: { id: job.id }, data: { state: "FAILED", error: error instanceof EngineError ? `${error.code}: ${error.message}` : error instanceof Error ? error.message : "Engine unavailable", finishedAt: new Date() } }); throw error; }
    return NextResponse.json({ ...job, displayName: jobDisplayName(job) }, { status: 202 });
  } catch (error) {
    if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) });
    if (error instanceof TrainingPreparationError) return NextResponse.json({ code: error.code, error: error.message }, { status: 400 });
    if (error instanceof JobValidationError) return NextResponse.json({ code: error.code, error: error.message }, { status: 400 });
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      const key = issue?.path.join(".") ?? "configuration";
      const messages: Record<string, string> = {
        name: "Enter a training job name of 1–100 characters.",
        "configuration.epochs": "Set epochs between 1 and 500.", "configuration.imgsz": "Set an image size from 64 to 2048 in steps of 32.",
        "configuration.batch": "Set a batch size between 1 and 512.", "configuration.workers": "Set workers between 0 and 32.",
        "configuration.patience": "Set patience between 0 and 500.", "configuration.seed": "Enter a nonnegative whole-number seed.",
        "configuration.confidence": "Set confidence between 0 and 1.", "configuration.iou": "Set NMS IoU between 0 and 1.",
        "configuration.device": "Choose CPU or CUDA.", "configuration.architecture": "Choose a supported YOLO11 architecture.",
      };
      const message = messages[key] ?? "Check the selected project, model, images and settings.";
      return NextResponse.json({ code: "VALIDATION_ERROR", error: message, fields: { [key]: message }, fieldCodes: { [key]: key } }, { status: 400 });
    }
    console.error("Job submission failed", { category: "UNCLASSIFIED" });
    return NextResponse.json({ code: "JOB_SUBMISSION_FAILED", error: "Could not submit the job. Check the server logs." }, { status: 400 });
  }
}
