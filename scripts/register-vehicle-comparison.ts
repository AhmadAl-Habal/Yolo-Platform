/** Register the two completed, locally generated experiments without changing their runs. */
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, realpath, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../src/server/db/client";
import { storagePath } from "../src/server/storage/service";
import { aiEngine } from "../src/server/ai/client";
import { validateCheckpoint } from "../src/server/models/validate-checkpoint";
import { nextClassColor, resolveClassColors } from "../src/lib/class-colors";

const slug = process.env.VEHICLE_COMPARISON_SLUG ?? "vehicle-plate-comparison";
if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new Error("Invalid comparison project slug.");
const marker = "LocalVision vehicle comparison: externally trained runs, distinct held-out datasets.";
const specs = [
  { key: "santu", title: "Santu", runKey: "vehicle-santu-20261224T104413Z", source: "santu.extracting", alias: "vehicle-comparison-santu-v1", sha: "5d7119dc671d66016dde4fad531b48111855cc4a14a4314ef2730167e529420e", archiveSha: "672c9db93ee6b98dc963b4adbbd23f6383a2a5abc3b8e61aa2dee0e86e30bbb8", plate: "license-plate", vehicle: ["vehicle"], license: "Annotations CC BY 4.0; source images CC BY 2.0", sourceUrl: "https://universe.roboflow.com/santu-qrdsr/license-plates-us-eu-ve3xn/dataset/1" },
  { key: "esmeralda", title: "Esmeralda", runKey: "vehicle-esmeralda-20261224T105805Z", source: "esmeralda", alias: "vehicle-comparison-esmeralda-v1", sha: "1b7b680bba206f118f333b4d67cd239a72781c07f0f8b68a21ab68a867e5e90f", archiveSha: "c4ed6a814b5cd04479b3b3d0a6e641a4fa247188c4a23286c399b862919454c0", plate: "License-plate", vehicle: ["Car", "Motorcycle"], license: "CC BY 4.0 (archive metadata)", sourceUrl: "https://universe.roboflow.com/esmeralda-tuidf/car-and-license-plate-detection-n68ss/dataset/1" },
] as const;
const root = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files");
const hashFile = async (file: string) => createHash("sha256").update(await readFile(file)).digest("hex");
async function json(file: string) { return JSON.parse(await readFile(file, "utf8")); }
async function ensureAlias(alias: string, target: string) {
  const link = storagePath("datasets", alias); const resolved = await realpath(target);
  const datasetsRoot = await realpath(path.join(root, "datasets"));
  if (!resolved.startsWith(`${datasetsRoot}${path.sep}`)) throw new Error("Dataset target is outside local dataset storage.");
  try { if (await realpath(link) !== resolved) throw new Error(`Dataset alias ${alias} refers to different data.`); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; await symlink(resolved, link, process.platform === "win32" ? "junction" : "dir"); }
}

async function run() {
  if (!process.argv.includes("--apply")) throw new Error("Pass --apply to register the verified local experiments.");
  const prepared = [];
  for (const spec of specs) {
    const runRoot = path.join(root, "runs", spec.runKey), sourceRoot = path.join(root, "datasets", "vehicle-comparison", spec.source);
    const [run, manifest, validation, test, audit, csv] = await Promise.all([json(path.join(runRoot, "run.json")), json(path.join(runRoot, "manifest.json")), json(path.join(runRoot, "evaluation-val", "evaluation.json")), json(path.join(runRoot, "evaluation-test", "evaluation.json")), json(path.join(sourceRoot, "comparison-audit.json")), readFile(path.join(runRoot, "results.csv"), "utf8")]);
    const weights = path.join(runRoot, "weights", "best.pt");
    const rows = csv.trim().split(/\r?\n/).slice(1);
    if (run.state !== "completed" || run.epochsCompleted !== 50 || rows.length !== 50 || manifest.sha256 !== spec.sha || await hashFile(weights) !== spec.sha || audit.archiveSha256 !== spec.archiveSha || audit.issues.length || audit.exactCrossSplit.length) throw new Error(`${spec.title}: run or dataset evidence did not validate.`);
    if (validation.split !== "val" || test.split !== "test" || JSON.stringify(validation.classMapping) !== JSON.stringify(manifest.classMapping) || JSON.stringify(test.classMapping) !== JSON.stringify(manifest.classMapping) || JSON.stringify(manifest.classMapping.map((item: { name: string }) => item.name)) !== JSON.stringify(audit.names)) throw new Error(`${spec.title}: split or class mapping mismatch.`);
    for (const metrics of [validation, test]) for (const key of ["precision", "recall", "mAP50", "mAP50_95"]) if (!Number.isFinite(metrics[key]) || metrics[key] < 0 || metrics[key] > 1) throw new Error(`${spec.title}: invalid ${key}.`);
    prepared.push({ spec, run, manifest, validation, test, audit, weights, sourceRoot });
  }
  if ((await aiEngine.health()).status !== "ready") throw new Error("Start the local AI engine before registration.");
  const existing = await db.project.findUnique({ where: { slug } });
  if (existing && existing.description !== marker) throw new Error("Project slug is already used by another project; refusing to alter it.");
  const project = existing ?? await db.project.create({ data: { name: "Vehicle & Plate Comparison", slug, description: marker, domainLabel: "Vehicle and license plate detection" } });
  const result = [];
  for (const { spec, run, manifest, validation, test, audit, weights, sourceRoot } of prepared) {
    await ensureAlias(spec.alias, sourceRoot);
    const engineDataset = await aiEngine.validateDataset(spec.alias);
    if (JSON.stringify(engineDataset.names) !== JSON.stringify(audit.names)) throw new Error(`${spec.title}: engine dataset validation failed.`);
    const datasetName = `Vehicle & Plate — ${spec.title}`;
    const dataset = await db.dataset.upsert({ where: { projectId_name: { projectId: project.id, name: datasetName } }, create: { projectId: project.id, name: datasetName, license: spec.license, sourceUrl: spec.sourceUrl }, update: {} });
    const counts = audit.splits;
    const splitCounts = { train: counts.train.images, val: counts.valid.images, test: counts.test.images };
    const perClass = Object.fromEntries(audit.names.map((name: string, index: number) => [name, [counts.train, counts.valid, counts.test].reduce((sum, item) => sum + (item.annotations[String(index)] ?? 0), 0)]));
    const statistics = { splitCounts, labelledImages: splitCounts.train + splitCounts.val + splitCounts.test, negativeImages: 0, objectCount: Object.values(perClass).reduce<number>((a, b) => a + Number(b), 0), perClass, previews: [] };
    const versionId = `${slug}-${spec.key}-dataset`;
    let version = await db.datasetVersion.findUnique({ where: { id: versionId } });
    if (version && (version.datasetId !== dataset.id || version.storageKey !== spec.alias || version.classMappingJson !== JSON.stringify(manifest.classMapping))) throw new Error(`${spec.title}: existing dataset record conflicts.`);
    if (!version) version = await db.datasetVersion.create({ data: { id: versionId, datasetId: dataset.id, version: 1, status: "READY", storageKey: spec.alias, originalFileName: `${spec.key}.zip`, classMappingJson: JSON.stringify(manifest.classMapping), statisticsJson: JSON.stringify(statistics), validationJson: "[]", license: spec.license, sourceUrl: spec.sourceUrl } });
    const classes = await db.objectClass.findMany({ where: { projectId: project.id } });
    const used = new Set(resolveClassColors(classes).values());
    for (const item of manifest.classMapping as Array<{ name: string }>) {
      if (classes.some((entry) => entry.displayName === item.name)) continue;
      const color = nextClassColor(used); used.add(color);
      await db.objectClass.upsert({ where: { projectId_displayName: { projectId: project.id, displayName: item.name } }, create: { projectId: project.id, stableKey: randomUUID(), displayName: item.name, color }, update: {} });
    }
    const modelId = `${slug}-${spec.key}-model`, jobId = `${slug}-${spec.key}-job`, fileName = `${spec.key}-yolo11n-50e.pt`;
    const modelDir = storagePath("models", project.id); await mkdir(modelDir, { recursive: true });
    const artifact = path.join(modelDir, fileName);
    try { await copyFile(weights, artifact, 1); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
    if (await hashFile(artifact) !== spec.sha) throw new Error(`${spec.title}: registered model artifact differs.`);
    const sidecar = { ...manifest, artifact, datasetYaml: path.join(sourceRoot, "data.yaml"), format: "PYTORCH" };
    try { await writeFile(`${artifact}.manifest.json`, JSON.stringify(sidecar, null, 2), { flag: "wx" }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
    const notes = { origin: "imported-completed-experiment", runKey: spec.runKey, jobId, configuration: run.configuration, effectiveConfiguration: run.effectiveConfiguration, provenance: run.provenance, durationSeconds: run.durationSeconds, epochsCompleted: run.epochsCompleted, trainingStartedAt: run.startedUtc, identifierConfig: { plateClasses: [spec.plate], vehicleClasses: spec.vehicle } };
    let model = await db.modelRecord.findUnique({ where: { id: modelId } });
    if (model && (model.projectId !== project.id || model.datasetVersionId !== version.id || model.artifactKey !== `${project.id}/${fileName}` || model.classMappingJson !== JSON.stringify(manifest.classMapping))) throw new Error(`${spec.title}: existing model record conflicts.`);
    if (!model) model = await db.modelRecord.create({ data: { id: modelId, projectId: project.id, datasetVersionId: version.id, name: `Vehicle & Plate — ${spec.title} — YOLO11n — 50 epochs`, version: "external-50e", architecture: "yolo11n", framework: "Ultralytics", format: "PYTORCH", status: "REGISTERED", artifactKey: `${project.id}/${fileName}`, classMappingJson: JSON.stringify(manifest.classMapping), notes: JSON.stringify(notes) } });
    await validateCheckpoint(model, spec.sha);
    if (model.status !== "VALIDATED") model = await db.modelRecord.update({ where: { id: model.id }, data: { status: "VALIDATED" } });
    const existingJob = await db.job.findUnique({ where: { id: jobId } });
    if (existingJob && (existingJob.projectId !== project.id || !existingJob.artifactRefsJson || JSON.parse(existingJob.artifactRefsJson).runKey !== spec.runKey)) throw new Error(`${spec.title}: existing experiment job conflicts.`);
    if (!existingJob) await db.job.create({ data: { id: jobId, projectId: project.id, name: `Imported experiment · ${spec.title} · YOLO11n`, type: "TRAINING", state: "COMPLETED", progress: 100, startedAt: new Date(run.startedUtc), finishedAt: new Date(run.finishedUtc), configurationJson: JSON.stringify({ ...run.configuration, datasetVersionId: version.id, origin: "imported-completed-experiment" }), artifactRefsJson: JSON.stringify({ runKey: spec.runKey, modelId: model.id, validation, test, run }) } });
    result.push({ dataset: spec.title, projectId: project.id, datasetVersionId: version.id, modelId: model.id, jobId, sha256: spec.sha });
  }
  console.log(JSON.stringify(result, null, 2));
}

try { await run(); } finally { await db.$disconnect(); }
