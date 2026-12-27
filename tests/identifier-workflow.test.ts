import { beforeEach, describe, expect, it, vi } from "vitest";

const { database } = vi.hoisted(() => ({ database: {
  knowledgeField: { findMany: vi.fn() }, classKnowledgeAssociation: { findMany: vi.fn() },
  knowledgeDetectionLink: { findMany: vi.fn() }, modelRecord: { findFirst: vi.fn() },
  objectClass: { findMany: vi.fn() }, modelKnowledgeClassMap: { findMany: vi.fn() },
  project: { findUnique: vi.fn() }, knowledgeEntry: { findMany: vi.fn() },
  job: { findUnique: vi.fn() }, knowledgeDetectionLinkWrite: vi.fn(), $transaction: vi.fn(),
} }));
vi.mock("@/server/db/client", () => ({ db: database }));
import { knowledgeForPredictions, snapshotPredictions } from "@/server/knowledge/linking";

describe("identifier observation lookup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    database.project.findUnique.mockResolvedValue({ name: "Fixture project" });
    database.knowledgeField.findMany.mockResolvedValue([]);
    database.classKnowledgeAssociation.findMany.mockResolvedValue([]);
    database.knowledgeDetectionLink.findMany.mockResolvedValue([]);
    database.modelRecord.findFirst.mockResolvedValue({ name: "Fixture model", classMappingJson: '[{"index":0,"name":"plate"}]' });
    database.objectClass.findMany.mockResolvedValue([]);
    database.modelKnowledgeClassMap.findMany.mockResolvedValue([]);
    database.knowledgeEntry.findMany.mockImplementation(async ({ where }) => where.projectId === "project-a" && where.identifierKey.in.includes("abc123") ? [{ id: "fictional", name: "Fictional vehicle", identifier: "ABC123", valuesJson: '{"owner":"Fictional owner"}', archivedAt: null }] : []);
  });
  function prediction(status = "recognized", confidence: number | null = 0.9) {
    return { images: [{ imageId: "image", detections: [{ classIndex: 0, className: "plate" }, { classIndex: 1, className: "vehicle" }], identifierObservations: [{ detectionIndex: 0, ocr: { status, text: "ABC123", confidence, engine: "consensus", verification: { status, text: "ABC123", confidence, engine: "tesseract" } }, normalizedIdentifier: "abc123", association: { status: "associated", vehicleIndex: 1 }, vehicleDetectionIndices: [1] }] }] };
  }
  it("uses project-scoped OCR lookup and leaves another project unmatched", async () => {
    const result = await knowledgeForPredictions("project-a", "model", prediction());
    expect(result.links["0:1"]).toMatchObject({ status: "matched", recordName: "Fictional vehicle", identifierEntered: "ABC123" });
    expect(database.knowledgeEntry.findMany).toHaveBeenCalledWith({ where: { projectId: "project-a", identifierKey: { in: ["abc123","abc 123"] } } });
    expect((await knowledgeForPredictions("project-b", "model", prediction())).links["0:1"].status).toBe("unmatched");
  });
  it("does not automatically match failed or low-confidence OCR", async () => {
    expect((await knowledgeForPredictions("project-a", "model", prediction("unavailable", null))).links["0:1"].status).toBe("not-configured");
    expect(database.knowledgeEntry.findMany).not.toHaveBeenCalled();
    const review = await knowledgeForPredictions("project-a", "model", prediction("recognized", 0.2));
    expect(review.links["0:1"].status).toBe("not-configured");
    expect(review.candidates?.["0:1"]).toMatchObject({recordId:"fictional",historical:false});
    expect(database.knowledgeEntry.findMany).toHaveBeenCalledTimes(1);
    expect(database.$transaction).not.toHaveBeenCalled();
  });
  it("does not link a single-engine reading or a disagreement even at high confidence", async () => {
    const single = prediction();
    single.images[0].identifierObservations[0].ocr.engine = "tesseract";
    expect((await knowledgeForPredictions("project-a", "model", single)).links["0:1"].recordId).toBeNull();
    const disagreement = prediction();
    disagreement.images[0].identifierObservations[0].ocr.verification.text = "ANOTHER";
    expect((await knowledgeForPredictions("project-a", "model", disagreement)).links["0:1"].recordId).toBeNull();
    const ambiguous = prediction();
    ambiguous.images[0].identifierObservations[0].association.status = "ambiguous";
    expect((await knowledgeForPredictions("project-a", "model", ambiguous)).links["0:1"].recordId).toBeNull();
    expect(database.knowledgeEntry.findMany).toHaveBeenCalledTimes(3);
    for (const [query] of database.knowledgeEntry.findMany.mock.calls)
      expect(query.where).toEqual({projectId:"project-a",identifierKey:{ in:["abc123","abc 123"] }});
    expect(database.$transaction).not.toHaveBeenCalled();
  });
  it("prefers a saved historical record over current lookup", async () => {
    database.knowledgeDetectionLink.findMany.mockResolvedValue([{ imageId: "image", detectionIndex: 0, status: "matched", method: "identifier", recordId: "fictional", recordSnapshotJson: '{"name":"Original owner","values":{}}', createdAt: new Date("2026-01-01T00:00:00Z"), identifierEntered: "ABC123" }]);
    const result = await knowledgeForPredictions("project-a", "model", prediction(), "job");
    expect(result.links["0:1"]).toMatchObject({ historical: true, recordName: "Original owner" });
    expect(database.knowledgeEntry.findMany).not.toHaveBeenCalled();
  });
  it("snapshots the automatic match for a completed job", async () => {
    const write = vi.fn((value) => value);
    Object.assign(database.knowledgeDetectionLink, { upsert: write });
    database.job.findUnique.mockResolvedValue({ id: "job", projectId: "project-a", type: "ANALYSIS", state: "COMPLETED", configurationJson: '{"modelId":"model"}', artifactRefsJson: JSON.stringify({ predictions: prediction() }) });
    database.$transaction.mockResolvedValue([]);
    await snapshotPredictions("job");
    expect(write).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ projectId: "project-a", identifierEntered: "ABC123", recordSnapshotJson: expect.stringContaining("Fictional owner") }) }));
  });
});
