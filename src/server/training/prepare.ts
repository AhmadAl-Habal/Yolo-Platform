import { z } from "zod";
import { db } from "@/server/db/client";
import { aiEngine } from "@/server/ai/client";
import { trainingConfigurationSchema } from "@/server/ai/contracts";
import { verifyTrustedModel } from "@/server/models/readiness";

export class TrainingPreparationError extends Error { constructor(public code: string, message: string) { super(message); } }

export const trainingInputSchema = z.object({
  projectId: z.string().min(1), datasetVersionId: z.string().min(1),
  sourceModelId: z.string().optional(), resumeJobId: z.string().optional(),
  configuration: z.record(z.string(), z.unknown()),
});

const publicConfiguration = trainingConfigurationSchema.omit({ source_model_key: true, resume_run_key: true });

export async function prepareTraining(input: z.infer<typeof trainingInputSchema>) {
  const project = await db.project.findUnique({ where: { id: input.projectId } });
  if (!project || project.status !== "ACTIVE") throw new TrainingPreparationError("PROJECT_UNAVAILABLE", "Select an active project.");
  const dataset = await db.datasetVersion.findUnique({ where: { id: input.datasetVersionId }, include: { dataset: true } });
  if (!dataset || dataset.dataset.projectId !== project.id || dataset.dataset.archivedAt || dataset.status !== "READY")
    throw new TrainingPreparationError("DATASET_UNAVAILABLE", "Select a ready, active dataset from this project.");
  const selected = publicConfiguration.parse(input.configuration);
  let sourceModelKey: string | null = null;
  let resumeRunKey: string | null = null;
  if (selected.init_mode === "custom") {
    const model = await db.modelRecord.findUnique({ where: { id: input.sourceModelId ?? "" } });
    if (!model || model.projectId !== project.id || model.archivedAt || model.status !== "VALIDATED" || !model.artifactKey)
      throw new TrainingPreparationError("CUSTOM_MODEL_UNAVAILABLE", "Select a validated, active custom model in this project.");
    const trusted = await verifyTrustedModel(model);
    if (!trusted.ready) throw new TrainingPreparationError(trusted.code, trusted.detail);
    if (model.architecture !== selected.architecture) throw new TrainingPreparationError("ARCHITECTURE_MISMATCH", "The custom model architecture differs from the selected architecture.");
    sourceModelKey = model.artifactKey;
  }
  if (selected.init_mode === "resume") {
    const prior = await db.job.findUnique({ where: { id: input.resumeJobId ?? "" } });
    if (!prior || prior.projectId !== project.id || prior.type !== "TRAINING" || prior.state !== "INTERRUPTED")
      throw new TrainingPreparationError("RESUME_UNAVAILABLE", "Select an interrupted training job from this project for a true resume.");
    const priorConfig = JSON.parse(prior.configurationJson) as Record<string, unknown>;
    if (priorConfig.datasetVersionId !== dataset.id || priorConfig.architecture !== selected.architecture ||
        priorConfig.epochs !== selected.epochs || priorConfig.device !== selected.device)
      throw new TrainingPreparationError("RESUME_CONFIG_MISMATCH", "Resume requires the original dataset, architecture, epoch target, and device.");
    const original = trainingConfigurationSchema.parse(priorConfig);
    const requiredSettings = ["imgsz", "batch", "workers", "amp", "patience", "seed", "lr0", "optimizer", "weight_decay", "momentum",
      "warmup_epochs", "mosaic", "mixup", "degrees", "fliplr", "freeze", "deterministic", "cache", "save_period"] as const;
    if (requiredSettings.some((key) => original[key] !== selected[key]))
      throw new TrainingPreparationError("RESUME_SETTINGS_MISMATCH", "Resume requires the original training parameters. Select the interrupted experiment to copy its settings.");
    resumeRunKey = typeof priorConfig.resume_run_key === "string" ? priorConfig.resume_run_key : `job-${prior.id}`;
  }
  const configuration = trainingConfigurationSchema.parse({ ...selected,
    base_model_id: selected.init_mode === "pretrained" ? selected.architecture : null,
    source_model_key: sourceModelKey, resume_run_key: resumeRunKey });
  const engineInput = { jobId: "preflight", projectId: project.id, datasetVersionId: dataset.id,
    datasetKey: dataset.storageKey, configuration };
  const preflight = await aiEngine.trainingPreflight(engineInput);
  return { project, dataset, configuration, preflight, sourceModelId: selected.init_mode === "custom" ? input.sourceModelId : null,
    resumeJobId: selected.init_mode === "resume" ? input.resumeJobId : null };
}
