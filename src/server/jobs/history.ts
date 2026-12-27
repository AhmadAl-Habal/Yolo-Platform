import { submissionErrorCode } from "@/server/ai/client";
import { publicJobError } from "@/server/ai/public-job-error";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { modelDisplayName } from "@/lib/model-presentation";
import { isTemporaryQuickTest } from "@/server/quick-test";

function record(value: string | null): Record<string, unknown> { try { const parsed = JSON.parse(value ?? "{}"); return parsed && typeof parsed === "object" ? parsed : {}; } catch { return {}; } }
export async function jobHistory(type: "TRAINING" | "ANALYSIS") {
  const jobs = (await db.job.findMany({ where: { type }, include: { project: true }, orderBy: { createdAt: "desc" } })).filter((item) => !isTemporaryQuickTest(item.configurationJson));
  const configs = jobs.map((job) => record(job.configurationJson));
  const modelIds = configs.map((config) => typeof config.modelId === "string" ? config.modelId : "").filter(Boolean);
  const datasetIds = configs.map((config) => typeof config.datasetVersionId === "string" ? config.datasetVersionId : "").filter(Boolean);
  const [models, datasets] = await Promise.all([db.modelRecord.findMany({ where: { id: { in: modelIds } } }), db.datasetVersion.findMany({ where: { id: { in: datasetIds } }, include: { dataset: true } })]);
  const modelMetadata = new Map(models.map((model) => [model.id, { name: model.name, architecture: model.architecture, createdAt: model.createdAt.toISOString() }]));
  const modelNames = new Map(models.map((model) => [model.id, modelDisplayName(model)]));
  const datasetNames = new Map(datasets.map((item) => [item.id, `${item.dataset.name} v${item.version}`]));
  return jobs.map((job, index) => { const config = configs[index], refs = record(job.artifactRefsJson); return { id: job.id, name: jobDisplayName(job), storedName: job.name, project: job.project.name, type: job.type, state: job.state, progress: job.progress, createdAt: job.createdAt.toISOString(), startedAt: job.startedAt?.toISOString() ?? null, finishedAt: job.finishedAt?.toISOString() ?? null, error: publicJobError(job.error), errorCode: submissionErrorCode(job.error), archived: !!job.archivedAt, configurationJson: job.configurationJson, dataset: datasetNames.get(String(config.datasetVersionId ?? "")) ?? null, model: modelNames.get(String(config.modelId ?? "")) ?? null, modelMetadata: modelMetadata.get(String(config.modelId ?? "")) ?? null, resultModelId: typeof refs.modelId === "string" ? refs.modelId : null }; });
}
