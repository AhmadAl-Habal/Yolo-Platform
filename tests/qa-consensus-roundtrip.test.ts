import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { expect, it, vi } from "vitest";

vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "qa-reviewer" } } }) }));

const source = process.env.LOCALVISION_QA02_DEMO;
it.skipIf(!source)("links a verified consensus, keeps a conflict manual and reopens both fictional snapshots", async () => {
  const predictions = JSON.parse(readFileSync(source!, "utf8"));
  const [truck, car, street] = predictions.images;
  const auto = truck.identifierObservations[0], conflict = car.identifierObservations[0];
  expect(auto).toMatchObject({ detectionIndex: 1, association: { status: "associated", vehicleIndex: 0 }, ocr: {
    engine: "consensus", text: "BBX 3499", verification: { engine: "tesseract", text: "BBX 3499", preparation: "rectified-words" },
  } });
  expect(conflict.ocr).toMatchObject({ text: "BEHM 927", verification: { text: "BEHY 927" } });
  expect(street.identifierObservations).toHaveLength(3);
  expect(new Set(street.identifierObservations.map((o: { association: { vehicleIndex: number } }) => o.association.vehicleIndex)).size).toBe(3);
  const filename = path.join(mkdtempSync(path.join(os.tmpdir(), "localvision-consensus-")), "qa.db");
  const sqlite = new Database(filename);
  const root = path.resolve("prisma", "migrations");
  for (const entry of readdirSync(root, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name).sort()) {
    sqlite.exec(readFileSync(path.join(root, entry, "migration.sql"), "utf8"));
  }
  sqlite.close();
  vi.stubEnv("DATABASE_URL", "file:" + filename.replaceAll("\\", "/"));
  const { db } = await import("@/server/db/client");
  try {
    const { knowledgeForPredictions, snapshotPredictions } = await import("@/server/knowledge/linking");
    const { POST } = await import("@/app/api/knowledge/links/route");
    const projectId = "qa02";
    await db.project.createMany({ data: [projectId, "other"].map((id) => ({ id, slug: id, name: id })) });
    await db.modelRecord.create({ data: { id: "santu", projectId, name: "QA", version: "1", format: "PYTORCH", classMappingJson: JSON.stringify([{ index: 0, name: "license-plate" }, { index: 1, name: "vehicle" }]) } });
    for (const image of predictions.images) {
      await db.libraryImage.create({ data: { id: image.imageId, projectId, hash: image.sourceSha256, storageKey: "qa02/" + image.imageId, fileName: "qa.jpg", width: image.width, height: image.height, bytes: 1, mimeType: "image/jpeg" } });
    }
    const record = { projectId, name: "Fictional truck", identifier: "BBX 3499", identifierKey: "bbx 3499", valuesJson: JSON.stringify({ owner: "Fictional QA" }) };
    await db.knowledgeEntry.create({ data: { ...record, projectId: "other" } });
    expect((await knowledgeForPredictions(projectId, "santu", predictions)).links["0:2"].status).toBe("unmatched");
    await db.knowledgeEntry.create({ data: { ...record, id: "truck" } });
    await expect(db.knowledgeEntry.create({ data: record })).rejects.toMatchObject({ code: "P2002" });
    await db.knowledgeEntry.create({ data: { projectId, id: "car", name: "Fictional car", identifier: "BEHM 927", identifierKey: "behm 927" } });
    await db.job.create({ data: { id: "demo", projectId, state: "COMPLETED", type: "ANALYSIS", configurationJson: JSON.stringify({ modelId: "santu" }), artifactRefsJson: JSON.stringify({ predictions }) } });
    await snapshotPredictions("demo");
    const saved = await knowledgeForPredictions(projectId, "santu", predictions, "demo");
    expect(saved.links["0:2"]).toMatchObject({ recordId: "truck", method: "automatic-ocr", status: "matched", historical: true });
    expect(saved.links["1:1"].recordId).toBeNull();
    const response = await POST(new Request("http://localhost/api/knowledge/links", { method: "POST", body: JSON.stringify({ jobId: "demo", imageId: car.imageId, detectionIndex: conflict.detectionIndex, identifier: "BEHM 927" }) }));
    expect(response.status).toBe(200);
    await db.knowledgeEntry.updateMany({ where: { projectId }, data: { name: "Edited", valuesJson: "{}" } });
    await db.$disconnect();
    const job = await db.job.findUniqueOrThrow({ where: { id: "demo" } });
    const restored = JSON.parse(job.artifactRefsJson!).predictions;
    expect(restored).toEqual(predictions);
    const reopened = await knowledgeForPredictions(projectId, "santu", restored, job.id);
    expect(reopened.links["0:2"]).toMatchObject({ recordName: "Fictional truck", values: { owner: "Fictional QA" }, method: "automatic-ocr", historical: true });
    expect(reopened.links["1:1"]).toMatchObject({ recordName: "Fictional car", identifierEntered: "BEHM 927", method: "identifier", historical: true });
  } finally {
    await db.$disconnect();
    vi.unstubAllEnvs();
  }
}, 30000);
