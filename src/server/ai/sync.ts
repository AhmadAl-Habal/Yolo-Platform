import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
import { aiEngine } from "@/server/ai/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { isTemporaryQuickTest } from "@/server/quick-test";
import { snapshotPredictions } from "@/server/knowledge/linking";

type ObjectMap = Record<string, unknown>;
const object = (value: unknown): ObjectMap => value && typeof value === "object" && !Array.isArray(value) ? value as ObjectMap : {};

async function registerTrainedModel(jobId: string, projectId: string, result: ObjectMap) {
  const runKey = String(result.runKey ?? "");
  const manifest = object(result.manifest);
  if (!/^[A-Za-z0-9_-]+$/.test(runKey) || !/^[a-f0-9]{64}$/.test(String(manifest.sha256 ?? ""))) throw new Error("Invalid training artifact reference.");
  const runRoot = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files", "runs", runKey);
  const weights = path.join(runRoot, "weights", "best.pt");
  const verified = await stat(weights);
  if (!verified.isFile()) throw new Error("Training checkpoint is missing.");
  const fileName = `${jobId}.pt`;
  const modelRoot = storagePath("models", projectId);
  await mkdir(modelRoot, { recursive: true });
  const artifact = path.join(modelRoot, fileName);
  try { await stat(artifact); } catch { await copyFile(weights, artifact); }
  const copied = await readFile(artifact);
  const { createHash } = await import("node:crypto");
  const actual = createHash("sha256").update(copied).digest("hex");
  if (actual !== manifest.sha256) throw new Error("Training checkpoint checksum changed.");
  const sidecar = { ...manifest, artifact, sha256: actual, format: "PYTORCH" };
  await writeFile(`${artifact}.manifest.json`, JSON.stringify(sidecar, null, 2));
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId } });
  const configuration = object(JSON.parse(job.configurationJson));
  const mapping = manifest.classMapping;
  const artifactKey = `${projectId}/${fileName}`;
  const name = jobDisplayName(job);
  for (let version = 1; version <= 100; version++) {
    const alreadyRegistered = await db.modelRecord.findFirst({ where: { projectId, artifactKey } });
    if (alreadyRegistered) return alreadyRegistered.id;
    try {
      const record = await db.modelRecord.create({ data: { projectId, datasetVersionId: String(configuration.datasetVersionId), name, version: String(version),
        architecture: String(manifest.architecture ?? "yolo11n"), framework: "Ultralytics", format: "PYTORCH", status: "VALIDATED",
        artifactKey, classMappingJson: JSON.stringify(mapping), notes: JSON.stringify({ origin: "dashboard-training", runKey, jobId, configuration,
          provenance: object(object(result.run).provenance), effectiveConfiguration: object(object(result.run).effectiveConfiguration),
          durationSeconds: object(result.run).durationSeconds ?? null,
          epochsCompleted: object(result.run).epochsCompleted ?? null,
          trainingStartedAt: object(result.run).startedUtc ?? job.startedAt?.toISOString() ?? null }) } });
      return record.id;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    }
  }
  throw new Error("Could not assign a model version for this training job.");
}

export async function syncJob(id: string) {
  const job = await db.job.findUnique({ where: { id } });
  if (!job) return null;
  if (["COMPLETED", "CANCELLED", "INTERRUPTED"].includes(job.state) || job.state === "FAILED" && job.artifactRefsJson) {
    if (job.state === "COMPLETED" && job.type === "ANALYSIS" && !isTemporaryQuickTest(job.configurationJson)) {
      let version = 0; try { version = JSON.parse(job.artifactRefsJson ?? "{}").knowledgeSnapshotVersion ?? 0; } catch { /* old result */ }
      if (version === 1) await snapshotPredictions(job.id);
    }
    return { ...job, engineDisconnected: false };
  }
  try {
    const remote = await aiEngine.getJob(id);
    const state = remote.state.toUpperCase();
    let refs = job.artifactRefsJson;
    if (state === "COMPLETED" && !refs) {
      const result = await aiEngine.getResults(id);
      if (job.type === "TRAINING") {
        const modelId = await registerTrainedModel(id, job.projectId, result);
        refs = JSON.stringify({ ...result, modelId });
      } else refs = JSON.stringify({ ...result, knowledgeSnapshotVersion: 1 });
    }
    const updated = await db.job.update({ where: { id }, data: { state, progress: Math.round(remote.progress), error: remote.error ?? null,
      startedAt: job.startedAt ?? (remote.startedAt && !Number.isNaN(Date.parse(remote.startedAt)) ? new Date(remote.startedAt) : null),
      finishedAt: ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(state) ? remote.finishedAt && !Number.isNaN(Date.parse(remote.finishedAt)) ? new Date(remote.finishedAt) : job.finishedAt : null,
      artifactRefsJson: refs } });
    if (state === "COMPLETED" && job.type === "ANALYSIS" && !isTemporaryQuickTest(job.configurationJson)) await snapshotPredictions(job.id);
    return { ...updated, engineDisconnected: false, engine: remote };
  } catch {
    return { ...job, engineDisconnected: true };
  }
}
