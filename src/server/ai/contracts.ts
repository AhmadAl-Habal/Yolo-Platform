import { z } from "zod";

export const engineHealthSchema = z.object({ status: z.enum(["ready", "unavailable", "degraded"]), version: z.string(), apiVersion: z.string() });
export const hardwareSchema = z.object({ devices: z.array(z.object({ name: z.string(), type: z.enum(["cpu", "cuda", "other"]), available: z.boolean(), memoryBytes: z.number().positive().optional() })),
  cudaIssue: z.string().nullish(), ocrBackend: z.enum(["tesseract", "rapidocr", "consensus", "unknown"]).optional(), ocrIssues: z.array(z.string()).optional() });
export const engineSystemSchema = z.object({ python: z.string(), torch: z.string(), ultralytics: z.string().nullable(), cudaAvailable: z.boolean(), cudaRuntime: z.string().nullable() });
export const baseModelCatalogSchema = z.object({ models: z.array(z.object({
  id: z.string(), name: z.string(), architecture: z.string(), variant: z.string(), usage: z.string(),
  parametersMillions: z.number(), cocoMap5095: z.number(), flopsBillions: z.number(), bytes: z.number(),
  referenceResolution: z.number(), benchmarkDataset: z.string(), pretrainedDataset: z.string(),
  benchmarkSource: z.string(), sourceUrl: z.string(), release: z.string(), licenseUrl: z.string(),
  task: z.string(), engineSupported: z.boolean(), state: z.string(), sha256: z.string().optional(),
  source: z.string().optional(), localBytes: z.number().optional(), downloadedBytes: z.number().optional(),
  totalBytes: z.number().optional(), progress: z.number().optional(), error: z.string().optional(), note: z.string().optional(),
})) });
export const trainingPreflightSchema = z.object({ ready: z.boolean(), errors: z.array(z.string()), warnings: z.array(z.string()), errorCodes: z.array(z.string()).optional(), warningCodes: z.array(z.string()).optional(),
  dataset: z.object({ names: z.array(z.string()), imageCounts: z.record(z.string(), z.number()),
    annotationCounts: z.record(z.string(), z.number()), normalizedYamlAvailable: z.boolean() }),
  hardware: z.object({ device: z.string(), freeBytes: z.number() }) });
export const trainingConfigurationSchema = z.object({
  architecture: z.enum(["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"]),
  init_mode: z.enum(["pretrained", "custom", "scratch", "resume"]).default("pretrained"),
  base_model_id: z.enum(["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"]).nullable().optional(),
  source_model_key: z.string().nullable().optional(), resume_run_key: z.string().nullable().optional(),
  epochs: z.number().int().min(1).max(500), imgsz: z.number().int().min(64).max(2048).multipleOf(32),
  batch: z.number().int().min(1).max(512), workers: z.number().int().min(0).max(32), device: z.enum(["cpu", "cuda"]),
  amp: z.boolean(), patience: z.number().int().min(0).max(500), seed: z.number().int().min(0),
  lr0: z.number().min(0).max(1).default(0.01), optimizer: z.enum(["auto", "SGD", "Adam", "AdamW", "Adamax", "NAdam", "RAdam", "RMSProp"]).default("auto"),
  weight_decay: z.number().min(0).max(1).default(0.0005), momentum: z.number().min(0).max(1).default(0.937),
  warmup_epochs: z.number().min(0).max(100).default(3), mosaic: z.number().min(0).max(1).default(1),
  mixup: z.number().min(0).max(1).default(0), degrees: z.number().min(0).max(180).default(0),
  fliplr: z.number().min(0).max(1).default(0.5), freeze: z.number().int().min(0).max(200).default(0),
  deterministic: z.boolean().default(true), cache: z.enum(["none", "ram", "disk"]).default("none"),
  save_period: z.number().int().min(-1).max(500).default(-1),
});
export const trainingRequestSchema = z.object({ jobId: z.string(), projectId: z.string(), datasetVersionId: z.string(), datasetKey: z.string(), configuration: trainingConfigurationSchema });
export const identifierConfigSchema = z.object({ plateClasses: z.array(z.string().min(1).max(100)).min(1).max(10), vehicleClasses: z.array(z.string().min(1).max(100)).min(1).max(10) });
export const inferenceRequestSchema = z.object({ jobId: z.string(), projectId: z.string(), modelId: z.string(), modelKey: z.string(), imageIds: z.array(z.string()).min(1).max(100), imageKeys: z.array(z.string()).min(1).max(100), confidence: z.number().min(0).max(1), iou: z.number().min(0).max(1), device: z.enum(["cpu", "cuda"]), identifierConfig: identifierConfigSchema.optional() });
export const engineJobSchema = z.object({ id: z.string(), type: z.enum(["training", "inference"]), state: z.enum(["queued", "running", "completed", "failed", "cancelled", "interrupted"]), progress: z.number().min(0).max(100), error: z.string().nullable().optional(), device: z.string(), startedAt: z.string().optional(), finishedAt: z.string().optional(), epoch: z.number().optional(), epochs: z.number().nullable().optional(), elapsedSeconds: z.number().optional(), estimatedRemainingSeconds: z.number().optional(), latestMetrics: z.record(z.string(), z.number()).optional(), processMemoryBytes: z.number().optional(), gpuMemoryBytes: z.number().nullable().optional(), systemCpuPercent: z.number().optional(), systemRamPercent: z.number().optional() });
export const engineResultSchema = z.record(z.string(), z.unknown());
const detectionSchema = z.object({ classIndex: z.number().int().nonnegative(), className: z.string(), confidence: z.number().min(0).max(1), boxPixelsXYXY: z.tuple([z.number(), z.number(), z.number(), z.number()]) }).passthrough();
export const inferenceResultSchema = z.object({ resultKey: z.string(), predictions: z.object({ images: z.array(z.object({ imageId: z.string(), annotatedKey: z.string(), width: z.number().positive(), height: z.number().positive(), processingMilliseconds: z.number().nonnegative(), detections: z.array(detectionSchema) }).passthrough()), imageCount: z.number().int().nonnegative(), detectionCount: z.number().int().nonnegative(), durationSeconds: z.number().nonnegative(), device: z.enum(["cpu", "cuda"]) }).passthrough() }).passthrough();
export const trainingResultSchema = z.object({ runKey: z.string(), checkpointKey: z.string(), manifest: z.object({ sha256: z.string().regex(/^[a-f0-9]{64}$/), architecture: z.string(), classMapping: z.array(z.object({ index: z.number().int().nonnegative(), name: z.string() })) }).passthrough(), validation: engineResultSchema, test: engineResultSchema }).passthrough();
export const jobResultSchema = z.union([trainingResultSchema, inferenceResultSchema]);
