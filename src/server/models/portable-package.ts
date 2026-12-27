import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import { z } from "zod";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
import { verifyTrustedModel } from "@/server/models/readiness";

export class ModelPackageError extends Error { constructor(public code: string, message: string) { super(message); } }
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const checksum = z.string().regex(/^[a-f0-9]{64}$/);
const mapping = z.array(z.object({ index: z.number().int().nonnegative(), name: z.string().min(1) })).min(1).refine((items) => items.every((item, index) => item.index === index), "Class mapping indices must be contiguous and ordered.");
const packageSchema = z.object({ schemaVersion: z.literal(1), model: z.object({ name: z.string().min(1).max(100), version: z.string().min(1).max(80), architecture: z.enum(["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"]), framework: z.string().nullable(), format: z.literal("PYTORCH"), classMapping: mapping, description: z.string().nullable(), tags: z.array(z.string().max(40)).max(20), configuration: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])), provenance: z.string().nullable(), experimentProvenance: z.record(z.string(), z.string()).optional(), trainingStartedAt: z.string().datetime().nullable(), durationSeconds: z.number().nonnegative().nullable(), epochsCompleted: z.number().int().positive().nullable() }), artifacts: z.array(z.object({ path: z.string(), sha256: checksum, bytes: z.number().int().positive() })).min(1).max(20) }).strict();
const plots = ["results.png", "confusion_matrix.png", "BoxPR_curve.png"];
const allowedArtifacts = ["weights/model.pt", "evaluation-val/evaluation.json", "evaluation-test/evaluation.json", ...plots.map((name) => `plots/${name}`), ...["val", "test"].flatMap((split) => plots.map((name) => `evaluation-${split}/${name}`))];
function note(value: string | null): Record<string, unknown> { try { const parsed = JSON.parse(value ?? "{}"); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; } }
function safeConfiguration(value: unknown) { const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}; return Object.fromEntries(["architecture", "init_mode", "epochs", "imgsz", "batch", "workers", "device", "amp", "patience", "seed", "lr0", "optimizer", "weight_decay", "momentum", "warmup_epochs", "mosaic", "mixup", "degrees", "fliplr", "freeze", "deterministic", "cache", "save_period"].flatMap((key) => typeof raw[key] === "string" || typeof raw[key] === "number" || typeof raw[key] === "boolean" ? [[key, raw[key]]] : [])); }
function safeProvenance(value: unknown) { const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}; return Object.fromEntries(["initializationMode", "baseModelId", "sourceSha256", "python", "torch", "ultralytics", "device"].flatMap((key) => typeof raw[key] === "string" && raw[key] ? [[key, raw[key]]] : [])); }
function safeDate(value: unknown) { return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null; }
function safeNumber(value: unknown) { return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null; }
function cleanedEvaluation(bytes: Buffer, split: "val" | "test") {
  const raw = JSON.parse(bytes.toString("utf8")) as Record<string, unknown>;
  if (raw.split !== split) throw new Error("Saved evaluation split does not match its folder.");
  return Buffer.from(JSON.stringify({ schemaVersion: 1, split, precision: raw.precision, recall: raw.recall, mAP50: raw.mAP50, mAP50_95: raw.mAP50_95, perClass: raw.perClass, trainingHistory: raw.trainingHistory, trainingDurationSeconds: raw.trainingDurationSeconds }));
}

export async function exportModelPackage(modelId: string) {
  const model = await db.modelRecord.findUnique({ where: { id: modelId } });
  if (!model) throw new ModelPackageError("MODEL_NOT_FOUND", "Model not found.");
  if (!(await verifyTrustedModel(model)).ready) throw new ModelPackageError("MODEL_EXPORT_UNTRUSTED", "Only locally validated, trusted checkpoints can be packaged.");
  const [projectId, fileName] = model.artifactKey!.split("/");
  const weights = await readFile(path.join(/* turbopackIgnore: true */ storagePath("models", projectId), fileName));
  const classMapping = mapping.parse(JSON.parse(model.classMappingJson));
  const notes = note(model.notes);
  const zip = new AdmZip();
  const artifacts: Array<{ path: string; sha256: string; bytes: number }> = [];
  function add(name: string, bytes: Buffer) { zip.addFile(name, bytes); artifacts.push({ path: name, sha256: sha256(bytes), bytes: bytes.length }); }
  add("weights/model.pt", weights);
  const runKey = typeof notes.runKey === "string" && /^[A-Za-z0-9_-]+$/.test(notes.runKey) ? notes.runKey : null;
  if (runKey) {
    const root = storagePath("runs", runKey);
    for (const split of ["val", "test"] as const) {
      try { add(`evaluation-${split}/evaluation.json`, cleanedEvaluation(await readFile(path.join(/* turbopackIgnore: true */ root, `evaluation-${split}`, "evaluation.json")), split)); } catch { /* This split is optional. */ }
    }
    for (const name of plots) {
      try { add(`plots/${name}`, await readFile(path.join(/* turbopackIgnore: true */ root, name))); } catch { /* Optional plot. */ }
      for (const split of ["val", "test"] as const) try { add(`evaluation-${split}/${name}`, await readFile(path.join(/* turbopackIgnore: true */ root, `evaluation-${split}`, name))); } catch { /* Optional plot. */ }
    }
  }
  let tags: string[] = []; try { tags = z.array(z.string()).parse(JSON.parse(model.tagsJson)); } catch { /* Earlier record. */ }
  const manifest = packageSchema.parse({ schemaVersion: 1, model: { name: model.name, version: model.version, architecture: model.architecture, framework: model.framework, format: "PYTORCH", classMapping, description: model.description, tags, configuration: safeConfiguration(notes.configuration), provenance: typeof notes.origin === "string" ? notes.origin : null, experimentProvenance: safeProvenance(notes.provenance), trainingStartedAt: safeDate(notes.trainingStartedAt), durationSeconds: safeNumber(notes.durationSeconds), epochsCompleted: Number.isInteger(notes.epochsCompleted) && (notes.epochsCompleted as number) > 0 ? notes.epochsCompleted : null }, artifacts });
  zip.addFile("package.json", Buffer.from(JSON.stringify(manifest, null, 2)));
  return zip.toBuffer();
}

export function inspectModelPackage(bytes: Buffer) {
  if (bytes.length > 200 * 1024 * 1024) throw new ModelPackageError("PACKAGE_TOO_LARGE", "Package exceeds 200 MB.");
  let zip: AdmZip;
  let entries: ReturnType<AdmZip["getEntries"]>;
  try { zip = new AdmZip(bytes); entries = zip.getEntries(); } catch { throw new ModelPackageError("PACKAGE_ZIP_INVALID", "The model package is not a readable ZIP archive."); }
  if (entries.length > 21 || entries.reduce((sum, entry) => sum + entry.header.size, 0) > 250 * 1024 * 1024 || entries.some((entry) => entry.isDirectory || !["package.json", ...allowedArtifacts].includes(entry.entryName) || entry.header.size > 200 * 1024 * 1024)) throw new ModelPackageError("PACKAGE_ENTRIES_INVALID", "Package contains unexpected or oversized entries.");
  const names = entries.map((entry) => entry.entryName);
  if (new Set(names).size !== names.length) throw new ModelPackageError("PACKAGE_DUPLICATE_PATHS", "Package contains duplicate paths.");
  const metadata = zip.getEntry("package.json");
  if (!metadata || metadata.header.size > 128 * 1024) throw new ModelPackageError("PACKAGE_MANIFEST_INVALID", "Package manifest is missing or oversized.");
  let manifest: z.infer<typeof packageSchema>;
  try { manifest = packageSchema.parse(JSON.parse(metadata.getData().toString("utf8"))); } catch { throw new ModelPackageError("PACKAGE_MANIFEST_INVALID", "The package manifest is malformed or unsupported."); }
  const listed = new Set(manifest.artifacts.map((item) => item.path));
  if (listed.size !== manifest.artifacts.length) throw new ModelPackageError("PACKAGE_DUPLICATE_PATHS", "Package manifest contains duplicate paths.");
  if (listed.size !== entries.length - 1 || !listed.has("weights/model.pt")) throw new ModelPackageError("PACKAGE_ARTIFACTS_INCOMPLETE", "Package artifact list is incomplete.");
  for (const artifact of manifest.artifacts) {
    if (!allowedArtifacts.includes(artifact.path)) throw new ModelPackageError("PACKAGE_PATH_INVALID", "Package artifact path is invalid.");
    const entry = zip.getEntry(artifact.path);
    if (!entry) throw new ModelPackageError("PACKAGE_ARTIFACT_MISSING", `Missing package artifact: ${artifact.path}`);
    const data = entry.getData();
    if (data.length !== artifact.bytes || sha256(data) !== artifact.sha256) throw new ModelPackageError("PACKAGE_CHECKSUM_MISMATCH", `Checksum mismatch: ${artifact.path}`);
  }
  return { manifest, zip };
}

export async function importModelPackage(projectId: string, bytes: Buffer) {
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project || project.status !== "ACTIVE") throw new ModelPackageError("PROJECT_UNAVAILABLE", "Choose an active project.");
  const { manifest, zip } = inspectModelPackage(bytes);
  const model = manifest.model;
  let version = model.version;
  if (await db.modelRecord.findFirst({ where: { projectId, name: model.name, version } })) version = `${version.slice(0, 48)}-import-${randomUUID().slice(0, 8)}`;
  const fileName = `${randomUUID()}.pt`;
  const root = storagePath("models", projectId);
  const artifact = path.join(/* turbopackIgnore: true */ root, fileName);
  const runKey = `portable-${randomUUID()}`;
  const runRoot = storagePath("runs", runKey);
  await mkdir(root, { recursive: true });
  await mkdir(runRoot, { recursive: true });
  try {
    const weights = zip.getEntry("weights/model.pt")!.getData();
    await writeFile(artifact, weights, { flag: "wx" });
    await writeFile(`${artifact}.manifest.json`, JSON.stringify({ format: "PYTORCH", task: "detect", architecture: model.architecture, classMapping: model.classMapping, sha256: sha256(weights) }), { flag: "wx" });
    for (const item of manifest.artifacts.filter((entry) => entry.path !== "weights/model.pt")) {
      const relative = item.path.startsWith("plots/") ? item.path.slice(6) : item.path;
      const destination = path.join(/* turbopackIgnore: true */ runRoot, relative);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, zip.getEntry(item.path)!.getData(), { flag: "wx" });
    }
    return await db.modelRecord.create({ data: { projectId, name: model.name, version, architecture: model.architecture, framework: model.framework, format: model.format, status: "REGISTERED", artifactKey: `${projectId}/${fileName}`, classMappingJson: JSON.stringify(model.classMapping), description: model.description, tagsJson: JSON.stringify(model.tags), notes: JSON.stringify({ origin: "portable-package", sourceProvenance: model.provenance, provenance: model.experimentProvenance ?? {}, runKey, configuration: model.configuration, trainingStartedAt: model.trainingStartedAt, durationSeconds: model.durationSeconds, epochsCompleted: model.epochsCompleted, packageIntegrityVerified: true }) } });
  } catch (error) { await rm(artifact, { force: true }); await rm(`${artifact}.manifest.json`, { force: true }); await rm(runRoot, { recursive: true, force: true }); throw error; }
}
