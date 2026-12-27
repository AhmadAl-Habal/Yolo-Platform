import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";
import { spawnSync } from "node:child_process";

vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "fixture-user" } } }) }));
vi.mock("@/server/ai/client", () => ({ aiEngine: { retryOcr: async () => ({ status: "recognized", text: "ABC1234", confidence: 0.89 }) } }));

describe("identifier persistence with isolated SQLite", () => {
  let db: typeof import("@/server/db/client").db;
  let linking: typeof import("@/server/knowledge/linking");
  let linkRoute: typeof import("@/app/api/knowledge/links/route");
  let associationRoute: typeof import("@/app/api/identifier-association/route");
  let ocrRoute: typeof import("@/app/api/identifier-ocr/route");
  let configRoute: typeof import("@/app/api/models/[id]/identifier-config/route");
  let observations = [{ detectionIndex: 1, ocr: { status: "recognized", text: "ABC1234", confidence: 0.89 }, normalizedIdentifier: "abc1234", association: { status: "associated", vehicleIndex: 0 } }];
  const detections = [{ classIndex: 0, className: "vehicle", confidence: 0.9, boxPixelsXYXY: [0, 0, 100, 100] }, { classIndex: 1, className: "plate", confidence: 0.8, boxPixelsXYXY: [20, 50, 60, 70] }];
  let predictions = { images: [{ imageId: "fixture-image", detections, identifierObservations: observations }] };

  beforeAll(async () => {
    if (process.env.LOCALVISION_TESSERACT && process.platform === "win32") {
      const program = [
        "import json", "from PIL import Image,ImageDraw,ImageFont", "from localvision_ai.identifier import enrich_detections",
        "im=Image.new('RGB',(800,300),'white')", "d=ImageDraw.Draw(im)", "d.rectangle((120,100,680,200),outline='black',width=3)",
        "d.text((145,110),'ABC1234',font=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',72),fill='black')",
        "boxes=[{'className':'vehicle','boxPixelsXYXY':[30,25,770,275]},{'className':'plate','boxPixelsXYXY':[120,100,680,200]}]",
        "print(json.dumps(enrich_detections(im,boxes,['plate'],['vehicle'])))",
      ].join("\n");
      const python = path.join(process.cwd(), "ai", ".venv", "Scripts", "python.exe");
      const output = spawnSync(python, ["-c", program], { env: { ...process.env, PYTHONPATH: path.join(process.cwd(), "ai", "src") }, encoding: "utf8", timeout: 30000 });
      if (output.status !== 0) throw new Error(`Fixture OCR failed: ${output.stderr}`);
      observations = JSON.parse(output.stdout);
      expect(observations[0]).toMatchObject({ ocr: { status: "recognized", text: "ABC1234" }, association: { status: "associated", vehicleIndex: 0 } });
      predictions = { images: [{ imageId: "fixture-image", detections, identifierObservations: observations }] };
    }
    // The second reading here is a fixture, not a claim of independent OCR.
    const consensus = observations.map((observation) => ({ ...observation, vehicleDetectionIndices: [0], ocr: { ...observation.ocr, engine: "consensus", verification: { ...observation.ocr, engine: "tesseract" } } }));
    predictions = { images: [{ imageId: "fixture-image", detections, identifierObservations: consensus }] };
    const directory = mkdtempSync(path.join(os.tmpdir(), "localvision-identifier-"));
    const filename = path.join(directory, "fixture.db");
    const sqlite = new Database(filename);
    for (const name of ["20261214205631_phase2_platform_core", "20261214215942_phase3_job_foundation", "20261214230000_init", "20261221060000_training_job_name", "20261221180000_platform_management", "20261222145557_knowledge_base_linking", "20261222150000_knowledge_model_class_map"]) sqlite.exec(readFileSync(path.join(process.cwd(), "prisma", "migrations", name, "migration.sql"), "utf8"));
    sqlite.close();
    process.env.DATABASE_URL = `file:${filename.replaceAll("\\", "/")}`;
    ({ db } = await import("@/server/db/client"));
    linking = await import("@/server/knowledge/linking");
    linkRoute = await import("@/app/api/knowledge/links/route");
    associationRoute = await import("@/app/api/identifier-association/route");
    ocrRoute = await import("@/app/api/identifier-ocr/route");
    configRoute = await import("@/app/api/models/[id]/identifier-config/route");
    await db.project.createMany({ data: [{ id: "fixture-a", name: "Fictional A", slug: "fictional-a" }, { id: "fixture-b", name: "Fictional B", slug: "fictional-b" }] });
    await db.modelRecord.create({ data: { id: "fixture-model", projectId: "fixture-a", name: "Fixture model", version: "1", format: "PYTORCH", notes: '{"origin":"fixture"}', classMappingJson: JSON.stringify([{ index: 0, name: "vehicle" }, { index: 1, name: "plate" }]) } });
    await db.libraryImage.create({ data: { id: "fixture-image", projectId: "fixture-a", fileName: "fictional.png", storageKey: "fixture-a/fictional.png", hash: "fixture-hash", mimeType: "image/png", width: 100, height: 100, bytes: 1 } });
    await db.knowledgeEntry.createMany({ data: [{ id: "record-a", projectId: "fixture-a", name: "Fictional car", identifier: "ABC1234", identifierKey: "abc1234", valuesJson: '{"owner":"Fictional owner"}' }, { id: "record-b", projectId: "fixture-b", name: "Other project", identifier: "ABC1234", identifierKey: "abc1234" }] });
    await db.job.create({ data: { id: "fixture-job", projectId: "fixture-a", type: "ANALYSIS", state: "COMPLETED", configurationJson: JSON.stringify({ modelId: "fixture-model", identifierConfig: { plateClasses: ["plate"], vehicleClasses: ["vehicle"] } }), artifactRefsJson: JSON.stringify({ predictions }) } });
  });
  afterAll(async () => { await db?.$disconnect(); });

  it("persists OCR off and on across reload while preserving other model notes", async () => {
    const ctx = { params: Promise.resolve({ id: "fixture-model" }) };
    const save = (config: unknown) => configRoute.PUT(new Request("http://localhost/config", { method: "PUT", body: JSON.stringify({ config }) }), ctx);
    const read = async () => (await configRoute.GET(new Request("http://localhost/config"), ctx)).json();
    expect((await save(null)).status).toBe(200);
    await db.$disconnect();
    expect(await read()).toEqual({ classes: ["vehicle", "plate"], config: null, disabled: true });
    expect((await save({ plateClasses: ["Plate"], vehicleClasses: ["vehicle"] })).status).toBe(400);
    expect((await read()).disabled).toBe(true);
    const config = { plateClasses: ["plate"], vehicleClasses: ["vehicle"] };
    expect((await save(config)).status).toBe(200);
    await db.$disconnect();
    expect(await read()).toEqual({ classes: ["vehicle", "plate"], config, disabled: false });
    expect(JSON.parse((await db.modelRecord.findUniqueOrThrow({ where: { id: "fixture-model" } })).notes!).origin).toBe("fixture");
  });

  it("matches, snapshots, corrects and reopens without altering predictions", async () => {
    const context = { params: Promise.resolve({ id: "fixture-model" }) };
    const configRequest = new Request("http://localhost/config", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ config: { plateClasses: ["plate"], vehicleClasses: ["vehicle"] } }) });
    expect((await configRoute.PUT(configRequest, context)).status).toBe(200);
    const notes = JSON.parse((await db.modelRecord.findUniqueOrThrow({ where: { id: "fixture-model" } })).notes!);
    expect(notes).toMatchObject({ origin: "fixture", identifierConfig: { plateClasses: ["plate"], vehicleClasses: ["vehicle"] } });
    const automatic = await linking.knowledgeForPredictions("fixture-a", "fixture-model", predictions);
    expect(automatic.links["0:2"]).toMatchObject({ status: "matched", method: "automatic-ocr", recordName: "Fictional car" });
    const rapid = { images: predictions.images.map((image) => ({ ...image, identifierObservations: image.identifierObservations.map((observation) => ({ ...observation, ocr: { ...observation.ocr, engine: "rapidocr" } })) })) };
    const rapidView = await linking.knowledgeForPredictions("fixture-a", "fixture-model", rapid);
    expect(rapidView.links["0:2"].recordId).toBeNull();
    const conflict = { images: predictions.images.map((image) => ({ ...image, identifierObservations: image.identifierObservations.map((observation) => ({ ...observation, ocr: { ...observation.ocr, engine: "consensus", text: "WRONG", confidence: 0.99, verification: { status: "recognized", text: "ABC1234", confidence: 0.99, engine: "tesseract" } }, vehicleDetectionIndices: [0] })) })) };
    await db.knowledgeEntry.create({ data: { id: "wrong-record", projectId: "fixture-a", name: "Different fictional car", identifier: "WRONG", identifierKey: "wrong" } });
    expect((await linking.knowledgeForPredictions("fixture-a", "fixture-model", conflict)).links["0:2"].recordId).toBeNull();
    const uncertain = structuredClone(conflict); uncertain.images[0].identifierObservations[0].ocr.text = "ABC1234"; uncertain.images[0].identifierObservations[0].association.status = "ambiguous";
    expect((await linking.knowledgeForPredictions("fixture-a", "fixture-model", uncertain)).links["0:2"].recordId).toBeNull();
    expect((await linking.identifierMatch("fixture-b", "ABC1234")).recordName).toBe("Other project");
    expect((await linking.identifierMatch("fixture-a", "UNKNOWN")).status).toBe("unmatched");
    await linking.snapshotPredictions("fixture-job");
    await db.knowledgeEntry.update({ where: { id: "record-a" }, data: { name: "Edited current record" } });
    await db.$disconnect();
    expect((await linking.knowledgeForPredictions("fixture-a", "fixture-model", predictions, "fixture-job")).links["0:2"].recordName).toBe("Fictional car");
    const request = (url: string, body: object) => new Request(`http://localhost/${url}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const correction = await linkRoute.POST(request("link", { jobId: "fixture-job", imageId: "fixture-image", detectionIndex: 1, identifier: "UNKNOWN" }));
    expect(correction.status).toBe(200);
    expect((await correction.json()).link.status).toBe("unmatched");
    const association = await associationRoute.POST(request("association", { jobId: "fixture-job", imageId: "fixture-image", detectionIndex: 1, vehicleIndex: 0 }));
    expect(association.status).toBe(200);
    const retry = await ocrRoute.POST(request("ocr", { jobId: "fixture-job", imageId: "fixture-image", detectionIndex: 1 }));
    expect(retry.status).toBe(200);
    await db.$disconnect();
    const job = await db.job.findUniqueOrThrow({ where: { id: "fixture-job" } });
    const reopened = JSON.parse(job.artifactRefsJson!);
    expect(reopened.predictions.images[0].detections).toEqual(detections);
    expect(reopened.predictions.images[0].identifierObservations[0]).toMatchObject({ ocr: { text: "ABC1234" }, manualAssociation: { vehicleIndex: 0 }, lastOcrRetry: { text: "ABC1234" } });
    expect((await linking.knowledgeForPredictions("fixture-a", "fixture-model", reopened.predictions, "fixture-job")).links["0:2"]).toMatchObject({ status: "unmatched", identifierEntered: "UNKNOWN", historical: true });
    await db.$disconnect();
    const program = [
      "import { db } from './src/server/db/client.ts';",
      "import { knowledgeForPredictions } from './src/server/knowledge/linking.ts';",
      "const job = await db.job.findUniqueOrThrow({where:{id:'fixture-job'}});",
      "const p = JSON.parse(job.artifactRefsJson).predictions;",
      "const view = await knowledgeForPredictions('fixture-a','fixture-model',p,'fixture-job');",
      "console.log(JSON.stringify({link:view.links['0:2'],observation:p.images[0].identifierObservations[0]}));",
      "await db.$disconnect();",
    ].join("\n");
    const freshProcess = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", program], { env: process.env, encoding: "utf8", timeout: 30000 });
    expect(freshProcess.status, freshProcess.stderr).toBe(0);
    expect(JSON.parse(freshProcess.stdout)).toMatchObject({ link: { status: "unmatched", historical: true, identifierEntered: "UNKNOWN" }, observation: { ocr: { text: "ABC1234" }, manualAssociation: { vehicleIndex: 0 }, lastOcrRetry: { text: "ABC1234" } } });
  });
});
