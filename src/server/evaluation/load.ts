import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db/client";
import { parseEvaluation, type EvaluationModel, type Plot, type SplitEvaluation } from "@/lib/evaluation-data";
import { modelDisplayName } from "@/lib/model-presentation";
import { classColorsByName } from "@/lib/class-colors";

const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value.trim() : null;
const epochCount = (value: unknown): number | null => typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
const seconds = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const validRunKey = (value: unknown): string | null => typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
const storage = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");

async function readEvaluation(runKey: string | null, split: "val" | "test"): Promise<SplitEvaluation | null> {
  if (!runKey) return null;
  try { return parseEvaluation(JSON.parse(await readFile(path.join(storage, "runs", runKey, `evaluation-${split}`, "evaluation.json"), "utf8")), split); }
  catch { return null; }
}

async function plot(modelId: string, runKey: string | null, name: string, title: string, places: Array<"test" | "val" | "training">): Promise<Plot | null> {
  if (!runKey) return null;
  for (const place of places) {
    const directory = place === "training" ? "" : `evaluation-${place}`;
    try {
      if (!(await stat(path.join(storage, "runs", runKey, directory, name))).isFile()) continue;
      const splitTitle = place === "training" ? title : `${place === "test" ? "Held-out test" : "Validation"} ${title.toLowerCase()}`;
      return { title: splitTitle, url: `/api/models/${modelId}/plots/${name}${place === "training" ? "" : `?split=${place}`}` };
    } catch { /* Try the next saved artifact. */ }
  }
  return null;
}

export async function loadEvaluationModels(): Promise<EvaluationModel[]> {
  const models = await db.modelRecord.findMany({ where: { status: "VALIDATED" }, include: { project: true, datasetVersion: { include: { dataset: true } } }, orderBy: { createdAt: "desc" } });
  const classes = await db.objectClass.findMany({ where: { projectId: { in: [...new Set(models.map((model) => model.projectId))] } } });
  const classColors = new Map([...new Set(models.map((model) => model.projectId))].map((projectId) => [projectId, classColorsByName(classes.filter((item) => item.projectId === projectId))]));
  const notes: Record<string, unknown>[] = models.map((model) => { try { return object(JSON.parse(model.notes ?? "{}")); } catch { return {}; } });
  const jobIds = notes.map((item) => text(item.jobId)).filter((id): id is string => !!id);
  const jobs = await db.job.findMany({ where: { id: { in: jobIds } }, select: { id: true, startedAt: true, configurationJson: true } });
  const jobsById = new Map(jobs.map((job) => [job.id, job]));

  return Promise.all(models.map(async (model, index) => {
    const note = notes[index];
    const job = jobsById.get(text(note.jobId) ?? "");
    let configuration = object(note.configuration);
    if (!Object.keys(configuration).length && job) try { configuration = object(JSON.parse(job.configurationJson)); } catch { /* Older configuration is unavailable. */ }
    const runKey = validRunKey(note.runKey);
    const [validation, test, trainingPlot, confusionPlot, precisionRecallPlot] = await Promise.all([
      readEvaluation(runKey, "val"), readEvaluation(runKey, "test"),
      plot(model.id, runKey, "results.png", "Saved training curves", ["training"]),
      plot(model.id, runKey, "confusion_matrix.png", "Confusion matrix", ["test", "val", "training"]),
      plot(model.id, runKey, "BoxPR_curve.png", "Precision–recall curve", ["test", "val", "training"]),
    ]);
    const history = validation?.history.length ? validation.history : test?.history ?? [];
    const allowedConfig = ["architecture", "epochs", "imgsz", "batch", "workers", "device", "amp", "patience", "seed"];
    const displayConfig = Object.fromEntries(allowedConfig.flatMap((key) => {
      const value = configuration[key];
      return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? [[key, String(value)]] : [];
    }));
    const notedStartedAt = text(note.trainingStartedAt);
    const parsedStartedAt = notedStartedAt && !Number.isNaN(Date.parse(notedStartedAt)) ? new Date(notedStartedAt).toISOString() : null;
    return {
      id: model.id, name: modelDisplayName(model), storedName: model.name, version: model.version,
      projectName: model.project.name, datasetName: model.datasetVersion?.dataset.name ?? "Dataset unavailable",
      datasetVersionId: model.datasetVersionId, architecture: model.architecture, status: model.status,
      modelCreatedAt: model.createdAt.toISOString(), trainingStartedAt: job?.startedAt?.toISOString() ?? parsedStartedAt,
      epochsCompleted: history.length || null, configuredEpochs: epochCount(configuration.epochs),
      durationSeconds: validation?.durationSeconds ?? test?.durationSeconds ?? seconds(note.durationSeconds),
      configuration: displayConfig, artifactKey: model.artifactKey, runKey, validation, test, classColors: classColors.get(model.projectId) ?? {},
      trainingPlot, confusionPlot, precisionRecallPlot,
    } satisfies EvaluationModel;
  }));
}
