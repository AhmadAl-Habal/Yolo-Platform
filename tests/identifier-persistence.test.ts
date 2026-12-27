import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";
import { spawnSync } from "node:child_process";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "fixture-user" } }) }, $context: { isTrustedOrigin: (s: string) => s === "http://localhost" } } }));
vi.mock("@/server/ai/sync", () => ({ syncJob: async (id: string) => (await import("@/server/db/client")).db.job.findUnique({ where: { id } }) }));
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
    process.env.STORAGE_ROOT = path.join(directory,"artifacts");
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
    expect(rapidView.candidates?.["0:2"]).toMatchObject({ recordId: "record-a", historical: false });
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
  it("applies the vehicle template and transactionally copies only compatible fictional data", async () => {
    const { applyVehicleTemplate, copyFictionalVehicle, VehicleConflict } = await import("@/server/knowledge/vehicle-template");
    const { fieldKey, identifierVariants } = await import("@/lib/knowledge");
    expect(fieldKey("Owner Name")).toBe("owner_name");
    expect(fieldKey("Vehicle Model")).toBe("vehicle_model");
    expect(fieldKey("اسم المالك")).toMatch(/^field_[a-z0-9]+$/);
    expect(fieldKey("اسم المالك")).toBe(fieldKey(" اسم المالك "));
    expect(identifierVariants("AB-12")).toEqual(["ab-12"]);
    await db.project.createMany({ data: ["from", "to", "conflict", "empty"].map(id => ({ id, slug:id, name:id })) });
    expect((await applyVehicleTemplate("from")).created).toBe(7);
    expect((await applyVehicleTemplate("from")).created).toBe(0);
    const values = { owner_age: 22, owner_name: "Demo", owner_id: "TEST", vehicle_make:"Demo", vehicle_color:"Blue", vehicle_model:"Fictional", vehicle_year: 2018 };
    const original = await db.knowledgeEntry.create({ data: { name:"Demo Vehicle 01", identifier:"BBX3499", identifierKey:"bbx3499", projectId:"from", valuesJson:JSON.stringify(values) } });
    const copy = await copyFictionalVehicle("from", "to");
    expect(copy).toMatchObject({ created:7, recordCreated:true });
    expect(copy.recordId).not.toBe(original.id);
    expect(await copyFictionalVehicle("from","to")).toEqual({ ...copy, created:0, recordCreated:false });
    expect(await db.knowledgeEntry.findUnique({ where: { id:original.id } })).toEqual(original);
    expect((await linking.identifierMatch("to","bbx3499",true)).values).toEqual(values);
    await db.knowledgeEntry.update({ where:{ id:copy.recordId }, data:{ name:"Do not overwrite" } });
    await expect(copyFictionalVehicle("from","to")).rejects.toThrow(VehicleConflict);
    await db.knowledgeField.create({ data:{ projectId:"conflict", key:"vehicle_year", type:"TEXT", label:"Custom" } });
    await expect(applyVehicleTemplate("conflict")).rejects.toThrow(VehicleConflict);
    await expect(copyFictionalVehicle("from","conflict")).rejects.toThrow(VehicleConflict);
    expect(await db.knowledgeField.count({where:{projectId:"conflict"}})).toBe(1);
    expect((await linking.identifierMatch("empty","BBX3499",true)).recordId).toBeNull();
    for (const text of ["BBX 3499","BBX3499","bbx3499"]) expect((await linking.identifierMatch("to",text,true)).recordId).toBe(copy.recordId);
    expect((await linking.identifierMatch("to","BBX 3499")).status).toBe("unmatched");
    await db.knowledgeEntry.create({ data: { name:"Collision", projectId:"to", identifier:"BBX 3499", identifierKey:"bbx 3499" } });
    expect((await linking.identifierMatch("to","BBX3499",true)).status).toBe("ambiguous");
  });

  it("keeps preview lookups read-only and rechecks scope and reviewed IDs before Quick Test save", async () => {
    const quick = await import("@/app/api/quick-tests/[id]/route");
    const jobId = "review-fixture", imageId = "fixture-image", detectionIndex = 1;
    const observed = { ...observations[0], ocr:{ status:"recognized", engine:"rapidocr", text:"ABC 1234", confidence:0.98 } };
    const sample = { images:[{ imageId, detections, identifierObservations:[observed] }] };
    const config = { modelId:"fixture-model", quickTest:true, saved:false, imageIds:[imageId] };
    await db.job.create({data:{id:jobId,projectId:"fixture-a",type:"ANALYSIS",state:"COMPLETED",configurationJson:JSON.stringify(config),artifactRefsJson:JSON.stringify({predictions:sample})}});
    const change = { imageId, detectionIndex, identifier:"abc1234", expectedRecordId:"record-a" };
    const post = (action:object) => linkRoute.POST(new Request("http://localhost/link",{method:"POST",body:JSON.stringify({jobId,imageId,detectionIndex,...action})}));
    const save = (entry:object, origin="http://localhost") => quick.PATCH(new Request("http://localhost/qa",{method:"PATCH",headers:{origin},body:JSON.stringify({manualLinks:[entry]})}),{params:Promise.resolve({id:jobId})});
    const view = await linking.knowledgeForPredictions("fixture-a","fixture-model",sample);
    expect(view.candidates?.["0:2"]).toMatchObject({recordId:"record-a",identifierEntered:"ABC 1234"});
    expect(view.links["0:2"].recordId).toBeNull();
    expect((await post({action:"lookup",identifier:" "})).status).toBe(400);
    expect((await (await post({action:"lookup",identifier:"UNKNOWN"})).json()).candidate.status).toBe("unmatched");
    expect((await (await post({action:"lookup",identifier:"ABC 1234"})).json()).candidate.recordId).toBe("record-a");
    expect((await post({recordId:"record-b"})).status).toBe(400);
    expect((await (await post({recordId:"record-a"})).json()).previewOnly).toBe(true);
    expect((await (await post(change)).json()).previewOnly).toBe(true);
    expect((await save(change,"https://wrong.invalid")).status).toBe(403);
    expect((await save({...change,expectedRecordId:"record-b"})).status).toBe(409);
    expect(await db.knowledgeDetectionLink.count({where:{jobId}})).toBe(0);
    expect((await save(change)).status).toBe(200);
    expect((await save(change)).status).toBe(200);
    expect(await db.knowledgeDetectionLink.count({where:{jobId}})).toBe(2);
    await db.$disconnect();
    const reopen = () => linking.knowledgeForPredictions("fixture-a","fixture-model",sample,jobId);
    expect((await reopen()).links["0:2"]).toMatchObject({recordId:"record-a",recordIdentifier:"ABC1234",identifierEntered:"abc1234",historical:true});
    expect((await post({recordId:"record-a"})).status).toBe(200);
    const before = (await reopen()).links["0:2"];
    await db.knowledgeEntry.update({where:{id:"record-a"},data:{archivedAt:new Date(),name:"New name"}});
    expect((await post({recordId:"record-a"})).status).toBe(400);
    expect((await reopen()).links["0:2"]).toEqual(before);
    expect(JSON.parse((await db.job.findUniqueOrThrow({where:{id:jobId}})).artifactRefsJson!).predictions).toEqual(sample);
  });
  it.skipIf(!process.env.LOCALVISION_VEHICLE_REVIEW)("imports the private demonstration CSV and Santu package in isolation", async () => {
    const dir = path.dirname(process.env.LOCALVISION_VEHICLE_REVIEW!);
    const csv = readFileSync(path.join(dir,"vehicle-demo.csv"),"utf8");
    const { importModelPackage } = await import("@/server/models/portable-package");
    const route = await import("@/app/api/projects/[id]/knowledge/route");
    const id = "transfer";
    await db.project.create({data:{id,name:"New local project",slug:id}});
    const ctx = { params:Promise.resolve({id}) };
    const send = (action:string) => route.POST(new Request("http://localhost/knowledge",{method:"POST",body:JSON.stringify({action,csv})}),ctx);
    expect((await (await send("vehicle.template")).json()).created).toBe(7);
    expect((await (await send("csv.preview")).json()).validCount).toBe(1);
    expect((await send("csv.import")).status).toBe(201);
    expect((await send("csv.import")).status).toBe(422);
    const choices = await route.GET(new Request("http://localhost/knowledge?choices=active"),ctx);
    expect((await choices.json()).recordChoices).toEqual([{name:"Demo Vehicle 01",identifier:"BBX3499",id:expect.any(String)}]);
    const model = await importModelPackage(id,readFileSync(path.join(dir,"Santu.localvision.zip")));
    expect(model.status).toBe("REGISTERED");
    expect(JSON.parse(model.classMappingJson).map((item:{name:string})=>item.name)).toEqual(["license-plate","vehicle"]);
    const {pred} = JSON.parse(readFileSync(process.env.LOCALVISION_VEHICLE_REVIEW!,"utf8"));
    const view = await linking.knowledgeForPredictions(id,model.id,pred);
    expect(view.links["0:2"].recordId).toBeNull();
    expect(view.candidates?.["0:2"]).toMatchObject({recordName:"Demo Vehicle 01",values:{vehicle_year:2015,owner_age:35,vehicle_model:"Silverado"}});
  });
});
