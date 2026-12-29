import { readFile } from "node:fs/promises";
import { authorizedStoredFile } from "@/server/storage/service";
import { rawMetrics } from "@/server/evaluation/raw-metrics";
import { parseTrainingCsv } from "@/lib/evaluation-data";
import { trainingSummary } from "@/lib/training-summary";
import { submissionErrorCode } from "@/server/ai/client";
import { publicJobError } from "@/server/ai/public-job-error";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { modelDisplayName } from "@/lib/model-presentation";
import { isTemporaryQuickTest } from "@/server/quick-test";

function record(value: string | null): Record<string, unknown> { try { const parsed = JSON.parse(value ?? "{}"); return parsed && typeof parsed === "object" ? parsed : {}; } catch { return {}; } }
export async function trainingRecord(job: { id: string; state: string }, config: Record<string, unknown>, refs: Record<string, unknown>) {
  const run = refs.run && typeof refs.run === "object" ? refs.run as Record<string, unknown> : null;
  let status = {};
  if (run?.epochsCompleted == null || run.durationSeconds == null) {
    // A resumed experiment can share a CSV with its interrupted predecessor.
    // Read the original job's own observation before looking at any shared history.
    try {
      const file = await authorizedStoredFile("engine-jobs", job.id, "status.json");
      const observed = record(await readFile(file, "utf8"));
      if (observed.id === job.id) status = observed;
    } catch { /* A legacy job may have no worker status. */ }
  }
  const result = trainingSummary(config, run, status);
  if (result.epochsCompleted === null && job.state === "COMPLETED") {
    const csv = await rawMetrics(refs.runKey ?? config.resume_run_key ?? `job-${job.id}`);
    if (csv) result.epochsCompleted = parseTrainingCsv(csv.toString("utf8")).at(-1)?.epoch ?? null;
  }
  return result;
}

export async function jobHistory(type: "TRAINING" | "ANALYSIS") {
  const jobs = (await db.job.findMany({ where: { type }, include: { project: true }, orderBy: { createdAt: "desc" } })).filter((item) => !isTemporaryQuickTest(item.configurationJson));
  const configs = jobs.map((job) => record(job.configurationJson));
  const modelIds = configs.map((config) => typeof config.modelId === "string" ? config.modelId : "").filter(Boolean);
  const datasetIds = configs.map((config) => typeof config.datasetVersionId === "string" ? config.datasetVersionId : "").filter(Boolean);
  const [models, datasets] = await Promise.all([db.modelRecord.findMany({ where: { id: { in: modelIds } } }), db.datasetVersion.findMany({ where: { id: { in: datasetIds } }, include: { dataset: true } })]);
  const modelMetadata = new Map(models.map((model) => [model.id, { name: model.name, architecture: model.architecture, createdAt: model.createdAt.toISOString() }]));
  const modelNames = new Map(models.map((model) => [model.id, modelDisplayName(model)]));
  const datasetNames = new Map(datasets.map((item) => [item.id, `${item.dataset.name} v${item.version}`]));
  return Promise.all(jobs.map(async (job, index) => {
    const config = configs[index], refs = record(job.artifactRefsJson);
    const modelId = String(config.modelId ?? "");
    return {
      id: job.id, projectId: job.projectId, predictionModelId: modelId, name: jobDisplayName(job), storedName: job.name, project: job.project.name,
      type: job.type, state: job.state, progress: job.progress, archived: !!job.archivedAt,
      createdAt: job.createdAt.toISOString(), startedAt: job.startedAt?.toISOString() ?? null,
      finishedAt: job.finishedAt?.toISOString() ?? null, error: publicJobError(job.error),
      errorCode: submissionErrorCode(job.error), configurationJson: job.configurationJson,
      training: type === "TRAINING" ? await trainingRecord(job, config, refs) : undefined,
      dataset: datasetNames.get(String(config.datasetVersionId ?? "")) ?? null,
      model: modelNames.get(modelId) ?? null, modelMetadata: modelMetadata.get(modelId) ?? null,
      resultModelId: typeof refs.modelId === "string" ? refs.modelId : null,
    };
  }));
}
