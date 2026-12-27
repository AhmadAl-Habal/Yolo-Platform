import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import Database from "better-sqlite3";

vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "fictional-reviewer" } } }) }));
const consensusPath = process.env.LOCALVISION_REAL_CONSENSUS_PREDICTIONS;
const predictionPath = consensusPath ?? process.env.LOCALVISION_REAL_RAPID_PREDICTIONS;

describe("real detector and experimental OCR with isolated fictional records", () => {
  let db: typeof import("@/server/db/client").db | undefined;
  afterAll(async () => { await db?.$disconnect(); });
  it.skipIf(!predictionPath)("requires manual review and preserves the corrected snapshot after reopening", async () => {
    const predictions = JSON.parse(readFileSync(predictionPath!, "utf8"));
    const image = predictions.images[0], observation = image.identifierObservations[0];
    expect(observation).toMatchObject({ ocr: { engine: consensusPath ? "consensus" : "rapidocr", text: "BBX 3499" }, association: { status: "associated", vehicleIndex: 0 } });
    if (consensusPath) expect(observation.ocr.verification).toMatchObject({ engine: "tesseract", status: "unreadable" });
    expect(observation.ocr.confidence).toBeGreaterThan(0.7);
    const directory = mkdtempSync(path.join(os.tmpdir(), "localvision-rapid-"));
    const filename = path.join(directory, "fixture.db"), sqlite = new Database(filename);
    const root = path.join(process.cwd(), "prisma", "migrations");
    for (const name of readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) sqlite.exec(readFileSync(path.join(root, name, "migration.sql"), "utf8"));
    sqlite.close(); process.env.DATABASE_URL = `file:${filename.replaceAll("\\", "/")}`;
    ({ db } = await import("@/server/db/client"));
    const linking = await import("@/server/knowledge/linking");
    const route = await import("@/app/api/knowledge/links/route");
    await db.project.createMany({ data: [{ id: "rapid-a", name: "Fictional A", slug: "rapid-a" }, { id: "rapid-b", name: "Fictional B", slug: "rapid-b" }] });
    await db.modelRecord.create({ data: { id: "rapid-model", projectId: "rapid-a", name: "Santu QA", version: "1", format: "PYTORCH", classMappingJson: JSON.stringify([{ index: 0, name: "license-plate" }, { index: 1, name: "vehicle" }]) } });
    await db.libraryImage.create({ data: { id: image.imageId, projectId: "rapid-a", fileName: "real.jpg", storageKey: "rapid-a/real.jpg", hash: "rapid-fixture", mimeType: "image/jpeg", width: image.width, height: image.height, bytes: 1 } });
    await db.knowledgeEntry.createMany({ data: [{ id: "rapid-record", projectId: "rapid-a", name: "Fictional record", identifier: "BBX 3499", identifierKey: "bbx 3499" }, { id: "foreign-record", projectId: "rapid-b", name: "Foreign project", identifier: "BBX 3499", identifierKey: "bbx 3499" }] });
    await db.job.create({ data: { id: "rapid-job", projectId: "rapid-a", type: "ANALYSIS", state: "COMPLETED", configurationJson: JSON.stringify({ modelId: "rapid-model" }), artifactRefsJson: JSON.stringify({ predictions }) } });
    const key = `0:${observation.detectionIndex + 1}`;
    expect((await linking.knowledgeForPredictions("rapid-a", "rapid-model", predictions)).links[key].recordId).toBeNull();
    expect((await linking.identifierMatch("rapid-a", "BBX 3499")).recordId).toBe("rapid-record");
    await linking.snapshotPredictions("rapid-job");
    const response = await route.POST(new Request("http://localhost/api/knowledge/links", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: "rapid-job", imageId: image.imageId, detectionIndex: observation.detectionIndex, identifier: "BBX 3499" }) }));
    expect(response.status).toBe(200);
    expect((await response.json()).link).toMatchObject({ status: "matched", method: "identifier", recordName: "Fictional record" });
    await db.knowledgeEntry.update({ where: { id: "rapid-record" }, data: { name: "Edited" } });
    await db.$disconnect();
    const program = `import {db} from './src/server/db/client.ts'; import {knowledgeForPredictions} from './src/server/knowledge/linking.ts'; const j=await db.job.findUniqueOrThrow({where:{id:'rapid-job'}}); const p=JSON.parse(j.artifactRefsJson).predictions; const v=await knowledgeForPredictions('rapid-a','rapid-model',p,'rapid-job'); console.log(JSON.stringify({link:v.links[${JSON.stringify(key)}],ocr:p.images[0].identifierObservations[0].ocr})); await db.$disconnect();`;
    const fresh = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", program], { env: process.env, encoding: "utf8", timeout: 30000 });
    expect(fresh.status, fresh.stderr).toBe(0);
    expect(JSON.parse(fresh.stdout)).toMatchObject({ link: { recordName: "Fictional record", identifierEntered: "BBX 3499", historical: true }, ocr: observation.ocr });
  }, 60000);
});
