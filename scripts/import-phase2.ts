import "dotenv/config";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/server/db/client";
import { importYoloDataset } from "../src/server/datasets/service";
import { storagePath } from "../src/server/storage/service";
import { recordActivity } from "../src/server/activity";

const root = process.cwd();
const runKey = "yolo11n-20261220T010343Z-a5f66c2a";
const runRoot = path.join(root, "storage", "files", "runs", runKey);
const zipPath = path.join(root, "storage", "files", "datasets", "construction-ppe-v1-import.zip");
const archiveName = path.basename(zipPath);
const datasetName = "Construction PPE";

try {
  const project = await db.project.upsert({ where: { slug: "construction-ppe-demo" }, update: {}, create: {
    name: "Construction PPE Demo", slug: "construction-ppe-demo", description: "Imported real YOLO11n demonstration", domainLabel: "Construction safety", status: "ACTIVE" } });
  const existingDataset = await db.dataset.findUnique({ where: { projectId_name: { projectId: project.id, name: datasetName } } });
  let version = existingDataset ? await db.datasetVersion.findFirst({ where: { datasetId: existingDataset.id, originalFileName: archiveName, status: "READY" }, orderBy: { version: "desc" } }) : null;
  if (!version) {
    const bytes = await readFile(zipPath);
    const archive = new File([bytes], archiveName, { type: "application/zip" });
    const imported = await importYoloDataset(project.id, datasetName, archive);
    if (imported.version.status !== "READY") throw new Error("Imported dataset did not pass validation.");
    version = imported.version;
  }
  const sourceManifest = JSON.parse(await readFile(path.join(runRoot, "manifest.json"), "utf8"));
  const run = JSON.parse(await readFile(path.join(runRoot, "run.json"), "utf8"));
  const validation = JSON.parse(await readFile(path.join(runRoot, "evaluation-val", "evaluation.json"), "utf8"));
  const test = JSON.parse(await readFile(path.join(runRoot, "evaluation-test", "evaluation.json"), "utf8"));
  if (run.state !== "completed" || run.epochsCompleted !== 50 || !Array.isArray(sourceManifest.classMapping)) throw new Error("Completed Phase 2 evidence is missing.");
  const source = path.join(runRoot, "weights", "best.pt");
  const hash = createHash("sha256").update(await readFile(source)).digest("hex");
  if (hash !== sourceManifest.sha256) throw new Error("Phase 2 checkpoint checksum mismatch.");
  const runtimeRun = path.resolve(root, process.env.STORAGE_ROOT ?? "storage/files", "runs", runKey);
  if (runtimeRun !== runRoot) {
    try { await stat(path.join(runtimeRun, "evaluation-test", "evaluation.json")); }
    catch { await cp(runRoot, runtimeRun, { recursive: true, errorOnExist: true, force: false }); }
  }
  const modelRoot = storagePath("models", project.id);
  await mkdir(modelRoot, { recursive: true });
  const artifact = path.join(modelRoot, "phase2-yolo11n-best.pt");
  try { await stat(artifact); } catch { await copyFile(source, artifact); }
  if (createHash("sha256").update(await readFile(artifact)).digest("hex") !== hash) throw new Error("Registered model checksum mismatch.");
  await writeFile(`${artifact}.manifest.json`, JSON.stringify({ ...sourceManifest, artifact,
    datasetYaml: path.join(storagePath("datasets", version.storageKey), "data.yaml"), format: "PYTORCH" }, null, 2));
  const portableConfiguration = Object.fromEntries(Object.entries(run.configuration ?? {}).filter(([key]) =>
    ["architecture", "epochs", "imgsz", "batch", "workers", "device", "amp", "patience", "seed"].includes(key)));
  const model = await db.modelRecord.upsert({ where: { projectId_name_version: { projectId: project.id, name: "Construction PPE YOLO11n", version: "phase2-50e" } }, update: {}, create: {
    projectId: project.id, datasetVersionId: version.id, name: "Construction PPE YOLO11n", version: "phase2-50e", architecture: sourceManifest.architecture,
    framework: "Ultralytics", format: "PYTORCH", status: "VALIDATED", artifactKey: `${project.id}/${path.basename(artifact)}`,
    classMappingJson: JSON.stringify(sourceManifest.classMapping), notes: JSON.stringify({ origin: "imported-completed-experiment", runKey,
      configuration: portableConfiguration, durationSeconds: run.durationSeconds, epochsCompleted: run.epochsCompleted,
      validation: { precision: validation.precision, recall: validation.recall, mAP50: validation.mAP50, mAP50_95: validation.mAP50_95 },
      test: { precision: test.precision, recall: test.recall, mAP50: test.mAP50, mAP50_95: test.mAP50_95 } }) } });
  await recordActivity("model.imported", "Verified 50-epoch YOLO11n experiment", project.id);
  console.log(JSON.stringify({ projectId: project.id, datasetVersionId: version.id, datasetKey: version.storageKey, modelId: model.id, runKey, classCount: sourceManifest.classMapping.length, testMap50: test.mAP50, testMap5095: test.mAP50_95 }));
} finally { await db.$disconnect(); }
