import { rawMetrics } from "@/server/evaluation/raw-metrics";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db/client";
import { parseEvaluation, parseTrainingCsv, trainingHistory, type EvaluationModel, type Plot, type SplitEvaluation } from "@/lib/evaluation-data";
import { modelDisplayName } from "@/lib/model-presentation";
import { classColorsByName } from "@/lib/class-colors";

const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value.trim() : null;
const epochCount = (value: unknown): number | null => typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
const seconds = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const validRunKey = (value: unknown): string | null => typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
const storage = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");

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
      const kind = name === "results.png" ? "training" : name === "confusion_matrix.png" ? "confusion" : name === "BoxPR_curve.png" ? "precisionRecall" : undefined;
      return { title: splitTitle, kind, split: place, url: `/api/models/${modelId}/plots/${name}${place === "training" ? "" : `?split=${place}`}` };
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
    const [validation, test, trainingPlot, confusionPlot, precisionRecallPlot, csv] = await Promise.all([

      readEvaluation(runKey, "val"), readEvaluation(runKey, "test"),
      plot(model.id, runKey, "results.png", "Saved training curves", ["training"]),
      plot(model.id, runKey, "confusion_matrix.png", "Confusion matrix", ["test", "val", "training"]),
      plot(model.id, runKey, "BoxPR_curve.png", "Precision–recall curve", ["test", "val", "training"]),
      rawMetrics(runKey),
    ]);
    const fromCsv = csv ? trainingHistory(parseTrainingCsv(csv.toString("utf8"))) : [];
    const history = fromCsv.length ? fromCsv : validation?.history.length ? validation.history : test?.history ?? [];
    const allowedConfig = ["architecture", "init_mode", "epochs", "imgsz", "batch", "workers", "device", "amp", "patience", "seed", "lr0", "optimizer", "weight_decay", "momentum", "warmup_epochs", "mosaic", "mixup", "degrees", "fliplr", "freeze", "deterministic", "cache", "save_period"];
    const displayConfig = Object.fromEntries(allowedConfig.flatMap((key) => {
      const value = configuration[key];
      return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? [[key, String(value)]] : [];
    }));
    const autoConfig: Record<string, string> = {};
    const effective = object(note.effectiveConfiguration);
    if (configuration.optimizer === "auto" && typeof effective.resolvedOptimizer === "string") {
      displayConfig.optimizer = `Auto → ${effective.resolvedOptimizer}`; autoConfig.optimizer = effective.resolvedOptimizer;
      const defaults = object(effective.resolvedOptimizerDefaults);
      if (typeof defaults.lr === "number") { displayConfig.lr0 = `Auto selected ${defaults.lr}`; autoConfig.lr0 = String(defaults.lr); }
      if (Array.isArray(defaults.betas) && typeof defaults.betas[0] === "number") { displayConfig.momentum = `Auto selected ${defaults.betas[0]}`; autoConfig.momentum = String(defaults.betas[0]); }
      else if (typeof defaults.momentum === "number") { displayConfig.momentum = `Auto selected ${defaults.momentum}`; autoConfig.momentum = String(defaults.momentum); }
    }
    const provenance = Object.fromEntries(Object.entries(object(note.provenance)).flatMap(([key, value]) =>
      typeof value === "string" && value ? [[key, value]] : []));
    const notedStartedAt = text(note.trainingStartedAt);
    const parsedStartedAt = notedStartedAt && !Number.isNaN(Date.parse(notedStartedAt)) ? new Date(notedStartedAt).toISOString() : null;
    return {
      id: model.id, name: modelDisplayName(model), storedName: model.name, version: model.version,
      projectName: model.project.name, datasetName: model.datasetVersion ? `${model.datasetVersion.dataset.name} v${model.datasetVersion.version}` : "Dataset unavailable",
      datasetVersionId: model.datasetVersionId, architecture: model.architecture, status: model.status,
      modelCreatedAt: model.createdAt.toISOString(), trainingStartedAt: job?.startedAt?.toISOString() ?? parsedStartedAt,
      history, hasRawMetrics: !!csv, epochsCompleted: history.at(-1)?.epoch || null, configuredEpochs: epochCount(configuration.epochs),
      durationSeconds: validation?.durationSeconds ?? test?.durationSeconds ?? seconds(note.durationSeconds),
      configuration: displayConfig, autoConfig, provenance, artifactKey: model.artifactKey, runKey, validation, test, classColors: classColors.get(model.projectId) ?? {},
      trainingPlot, confusionPlot, precisionRecallPlot,
    } satisfies EvaluationModel;
  }));
}
