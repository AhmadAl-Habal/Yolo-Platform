/** Explicit, idempotent academic demo seed. Preview by default; --apply writes only the demo project. */
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { copyFile, link, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import { db } from "../src/server/db/client";
import { splitDirectories } from "../src/server/datasets/explorer";
import { verifyTrustedModel } from "../src/server/models/readiness";
import { storagePath } from "../src/server/storage/service";
import { nextClassColor } from "../src/lib/class-colors";

const slug = "construction-ppe-academic-demo";
const marker = "[LocalVision academic demo v1]";
const runKey = "yolo11n-20261220T010343Z-a5f66c2a";
const sampleNames = ["source-00f1fbfd9c8193a3c5a071512cf8c0a7.jpg", "source-23d79ca5bf1c6544231641a70af3f37d.jpg"];
const sourceUrl = "https://docs.ultralytics.com/datasets/detect/construction-ppe/";
const fieldDefinitions = [
  { key: "category", label: "Category", type: "TEXT", required: true, displayOrder: 0 },
  { key: "general_description", label: "General description", type: "LONG_TEXT", required: true, displayOrder: 1 },
  { key: "typical_application", label: "Typical application", type: "LONG_TEXT", required: false, displayOrder: 2 },
  { key: "reference_url", label: "Dataset reference", type: "URL", required: false, displayOrder: 3 },
  { key: "demo_note", label: "Demonstration note", type: "LONG_TEXT", required: true, displayOrder: 4 },
] as const;
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const json = async (file: string) => JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
const mapping = (value: unknown): Array<{ index: number; name: string }> => Array.isArray(value) && value.every((item) => Number.isInteger(item?.index) && typeof item?.name === "string") ? value : [];
const fileExists = async (file: string) => stat(file).then((item) => item.isFile()).catch(() => false);
const imageFile = /\.(jpe?g|png|webp|bmp)$/i;
function category(name: string) { return name === "Person" ? "Person detection" : name === "forklift" ? "Industrial vehicle" : name.startsWith("no_") ? "Visible PPE-related label" : "PPE item"; }
function description(name: string) { if (name === "Person") return "Illustrative information for the Person detection class. This record does not identify a person."; if (name === "forklift") return "Illustrative information for the forklift detection class. This record does not identify a particular machine."; if (name.startsWith("no_")) return `Illustrative explanation of the dataset label ${name}. Review the image context manually; a detection is not a safety finding.`; return `Illustrative information for the ${name} object class in the Construction PPE dataset.`; }
const note = "Demonstration data only. This is not an equipment specification, individual identity, or safety assessment.";

async function prepare() {
  const candidates = await db.modelRecord.findMany({ where: { status: "VALIDATED", architecture: "yolo11n", artifactKey: { not: null } }, include: { datasetVersion: { include: { dataset: true } } } });
  const source = candidates.find((item) => { try { return (JSON.parse(item.notes ?? "{}") as { runKey?: string }).runKey === runKey; } catch { return false; } });
  if (!source?.datasetVersion || source.datasetVersion.status !== "READY" || !source.artifactKey) throw new Error("Import and validate the completed Construction PPE experiment first (npm run import:phase2).");
  const trust = await verifyTrustedModel(source); if (!trust.ready) throw new Error(`Source model is not ready: ${trust.detail}`);
  const root = storagePath("runs", runKey), run = await json(path.join(root, "run.json")), manifest = await json(path.join(root, "manifest.json"));
  const val = await json(path.join(root, "evaluation-val", "evaluation.json")), test = await json(path.join(root, "evaluation-test", "evaluation.json"));
  const ordered = mapping(manifest.classMapping), sourceMapping = mapping(JSON.parse(source.classMappingJson)), datasetMapping = mapping(JSON.parse(source.datasetVersion.classMappingJson));
  if (run.state !== "completed" || run.epochsCompleted !== 50 || ordered.length !== 12 || JSON.stringify(ordered) !== JSON.stringify(sourceMapping) || JSON.stringify(ordered) !== JSON.stringify(datasetMapping)) throw new Error("The completed run or ordered class mappings do not match.");
  if (val.split !== "val" || test.split !== "test" || ![val.mAP50, val.mAP50_95, test.mAP50, test.mAP50_95].every((value) => typeof value === "number" && Number.isFinite(value))) throw new Error("Separate validation and held-out test evaluations are missing.");
  const sourceWeight = path.join(storagePath("models", source.projectId), path.basename(source.artifactKey));
  const hash = sha256(await readFile(sourceWeight)); if (hash !== manifest.sha256) throw new Error("Source checkpoint checksum differs from the run manifest.");
  const dataset = source.datasetVersion;
  const split = await splitDirectories(dataset);
  const counts = Object.fromEntries(await Promise.all((["train", "val", "test"] as const).map(async (name) => [name, (await readdir(path.join(split.root, split.directories[name]!))).filter((entry) => imageFile.test(entry)).length])));
  const stored = JSON.parse(dataset.statisticsJson) as { splitCounts?: Record<string, number> };
  if (["train", "val", "test"].some((name) => counts[name] !== stored.splitCounts?.[name]) || counts.train !== 800 || counts.val !== 100 || counts.test !== 100) throw new Error("The imported dataset split counts are not the verified 800/100/100 baseline.");
  const packageReadme = await readFile(path.join(split.root, "README.md"), "utf8");
  const splitManifest = await json(path.join(split.root, "split-manifest.json"));
  if (!packageReadme.includes("CC BY 4.0") || splitManifest.license !== "CC BY 4.0") throw new Error("Dataset license or attribution metadata is unavailable.");
  const testDirectory = path.join(split.root, split.directories.test!);
  for (const file of sampleNames) if (!await fileExists(path.join(testDirectory, file))) throw new Error(`Held-out example image missing: ${file}`);
  const historyRows = (await readFile(path.join(root, "results.csv"), "utf8")).trim().split(/\r?\n/).length - 1;
  if (historyRows !== 50) throw new Error("Training history does not contain 50 recorded epochs.");
  return { source, dataset, ordered, root, sourceWeight, hash, counts, validation: val, test, testDirectory, run };
}

async function ensureFile(source: string, destination: string, expectedHash: string) {
  await mkdir(path.dirname(destination), { recursive: true });
  if (!await fileExists(destination)) { try { await link(source, destination); } catch { await copyFile(source, destination); } }
  if (sha256(await readFile(destination)) !== expectedHash) throw new Error(`Existing demo artifact differs from its verified source: ${destination}`);
}

async function apply(plan: Awaited<ReturnType<typeof prepare>>) {
  const existing = await db.project.findUnique({ where: { slug } });
  if (existing && !existing.description?.includes(marker)) throw new Error("The demo slug already belongs to another project; nothing was changed.");
  const project = existing ?? await db.project.create({ data: { name: "Construction PPE Academic Demo", slug, description: `${marker} Verified 50-epoch YOLO11n lifecycle and illustrative Knowledge Base.`, domainLabel: "Construction PPE" } });
  const datasetName = "Construction PPE · academic demo";
  const demoDataset = await db.dataset.upsert({ where: { projectId_name: { projectId: project.id, name: datasetName } }, update: {}, create: { projectId: project.id, name: datasetName, description: "Shared read-only imported dataset; 800 train, 100 validation, 100 held-out test images.", license: "CC BY 4.0", sourceUrl } });
  let version = await db.datasetVersion.findFirst({ where: { datasetId: demoDataset.id, version: 1 } });
  if (!version) version = await db.datasetVersion.create({ data: { datasetId: demoDataset.id, version: 1, status: "READY", storageKey: plan.dataset.storageKey, originalFileName: plan.dataset.originalFileName, description: "Shared verified Construction PPE package. Held-out test was split from the original validation images.", license: "CC BY 4.0", sourceUrl, classMappingJson: plan.dataset.classMappingJson, statisticsJson: plan.dataset.statisticsJson, validationJson: plan.dataset.validationJson } });
  if (version.storageKey !== plan.dataset.storageKey || version.classMappingJson !== plan.dataset.classMappingJson || version.status !== "READY") throw new Error("Existing demo dataset version is incompatible; no overwrite was performed.");
  const sourceClasses = await db.objectClass.findMany({ where: { projectId: plan.source.projectId } });
  const usedColors = new Set<string>();
  const classes = [];
  for (const item of plan.ordered) {
    const sourceClass = sourceClasses.find((row) => row.displayName === item.name);
    const color = sourceClass?.color && !usedColors.has(sourceClass.color) ? sourceClass.color : nextClassColor(usedColors);
    usedColors.add(color);
    const cls = await db.objectClass.upsert({ where: { projectId_displayName: { projectId: project.id, displayName: item.name } }, update: {}, create: { projectId: project.id, stableKey: randomUUID(), displayName: item.name, color } });
    classes.push(cls);
  }
  const modelFile = "academic-demo-yolo11n-50e.pt", targetWeight = path.join(storagePath("models", project.id), modelFile);
  await ensureFile(plan.sourceWeight, targetWeight, plan.hash);
  const sidecar = `${targetWeight}.manifest.json`;
  if (!await fileExists(sidecar)) await writeFile(sidecar, JSON.stringify({ ...await json(`${plan.sourceWeight}.manifest.json`), artifact: targetWeight, datasetYaml: path.join(storagePath("datasets", version.storageKey), "data.yaml") }, null, 2));
  const modelName = "Construction PPE YOLO11n · academic demo";
  const demoModel = await db.modelRecord.upsert({ where: { projectId_name_version: { projectId: project.id, name: modelName, version: "50e-verified" } }, update: {}, create: { projectId: project.id, datasetVersionId: version.id, name: modelName, version: "50e-verified", architecture: plan.source.architecture, framework: plan.source.framework, format: "PYTORCH", status: "VALIDATED", artifactKey: `${project.id}/${modelFile}`, classMappingJson: plan.source.classMappingJson, description: "Verified 50-epoch Construction PPE checkpoint; evaluation artifacts are shared with the original run.", notes: plan.source.notes } });
  if (demoModel.artifactKey !== `${project.id}/${modelFile}` || demoModel.datasetVersionId !== version.id || demoModel.classMappingJson !== plan.source.classMappingJson || !(await verifyTrustedModel(demoModel)).ready) throw new Error("Existing demo model is incompatible or not ready; no overwrite was performed.");
  for (const definition of fieldDefinitions) {
    const field = await db.knowledgeField.upsert({ where: { projectId_key: { projectId: project.id, key: definition.key } }, update: {}, create: { projectId: project.id, ...definition, description: "Illustrative academic demo field" } });
    if (field.type !== definition.type || field.required !== definition.required) throw new Error(`Demo field ${definition.key} has an incompatible definition.`);
  }
  for (const cls of classes) {
    const name = `Demo class · ${cls.displayName}`;
    let record = await db.knowledgeEntry.findFirst({ where: { projectId: project.id, name } });
    if (!record) record = await db.knowledgeEntry.create({ data: { projectId: project.id, name, description: description(cls.displayName), valuesJson: JSON.stringify({ category: category(cls.displayName), general_description: description(cls.displayName), typical_application: "Illustrates database enrichment of a detected class; inspect each image independently.", reference_url: sourceUrl, demo_note: note }) } });
    await db.classKnowledgeAssociation.upsert({ where: { classId: cls.id }, update: {}, create: { projectId: project.id, classId: cls.id, recordId: record.id } });
  }
  const fictionalName = "Demo fictional asset · forklift 001", fictionalId = "DEMO-FORKLIFT-001";
  const fictional = await db.knowledgeEntry.findUnique({ where: { projectId_identifierKey: { projectId: project.id, identifierKey: fictionalId.toLowerCase() } } });
  if (!fictional) await db.knowledgeEntry.create({ data: { projectId: project.id, name: fictionalName, identifier: fictionalId, identifierKey: fictionalId.toLowerCase(), description: "Fictional inventory record for manually demonstrating identifier lookup. It is not a real machine.", valuesJson: JSON.stringify({ category: "Fictional inventory example", general_description: "This illustrative entry demonstrates manual exact identifier matching on a selected forklift detection.", typical_application: "Demo only; no physical asset identity is inferred from YOLO.", reference_url: sourceUrl, demo_note: note }) } });
  const source = await db.imageSource.findFirst({ where: { projectId: project.id, name: "Held-out test examples" } }) ?? await db.imageSource.create({ data: { projectId: project.id, name: "Held-out test examples", description: "Two real images from the dataset's held-out test split; not new external photographs." } });
  const batch = await db.imageBatch.findFirst({ where: { projectId: project.id, name: "Academic demo examples" } }) ?? await db.imageBatch.create({ data: { projectId: project.id, sourceId: source.id, name: "Academic demo examples", description: "Two held-out dataset images for Quick Test or batch analysis." } });
  const images = [];
  for (const [index, file] of sampleNames.entries()) {
    const imageSource = path.join(plan.testDirectory, file), bytes = await readFile(imageSource), hash = sha256(bytes);
    let image = await db.libraryImage.findFirst({ where: { projectId: project.id, hash } });
    if (!image) {
      const stored = `academic-demo-test-${index + 1}.jpg`;
      await ensureFile(imageSource, path.join(storagePath("images", project.id), stored), hash);
      const size = imageSize(bytes); if (!size.width || !size.height) throw new Error("Demo image dimensions are unavailable.");
      image = await db.libraryImage.create({ data: { projectId: project.id, sourceId: source.id, batchId: batch.id, fileName: file, displayName: `Held-out test example ${index + 1}`, storageKey: `${project.id}/${stored}`, hash, mimeType: "image/jpeg", width: size.width, height: size.height, bytes: bytes.length } });
    }
    images.push(image);
  }
  return { projectId: project.id, datasetVersionId: version.id, modelId: demoModel.id, imageIds: images.map((item) => item.id), classCount: classes.length, knowledgeRecordCount: await db.knowledgeEntry.count({ where: { projectId: project.id } }), sharedDatasetKey: version.storageKey, sharedRunKey: runKey };
}

try {
  if (process.argv.slice(2).some((value) => value !== "--apply" && value !== "--help")) throw new Error("Use --apply to create the demo, or omit it for a read-only preview.");
  if (process.argv.includes("--help")) console.log("Preview: npm run demo:setup\nApply: npm run demo:setup -- --apply");
  else { const plan = await prepare(); console.log(JSON.stringify({ mode: process.argv.includes("--apply") ? "apply" : "preview", demoProject: "Construction PPE Academic Demo", baseline: { architecture: "yolo11n", epochs: 50, checkpointSha256: plan.hash, datasetSplits: plan.counts, classes: plan.ordered.map((item) => item.name), validation: { mAP50: plan.validation.mAP50, mAP50_95: plan.validation.mAP50_95 }, heldOutTest: { mAP50: plan.test.mAP50, mAP50_95: plan.test.mAP50_95 } }, sharedDatasetAndRun: true, sampleImages: sampleNames })); if (process.argv.includes("--apply")) console.log(JSON.stringify(await apply(plan))); }
} catch (error) { console.error(error instanceof Error ? error.message : "Demo setup failed."); process.exitCode = 1; }
finally { await db.$disconnect(); }
