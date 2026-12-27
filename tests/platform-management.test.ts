import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { inspectModelPackage } from "@/server/models/portable-package";
import { orphanCandidates } from "@/server/storage/diagnostics";

const digest = (value: Buffer) => createHash("sha256").update(value).digest("hex");
function packageBytes(overrides: Record<string, unknown> = {}) {
  const weights = Buffer.from("fixture model bytes");
  const manifest = { schemaVersion: 1, model: { name: "Test model", version: "1", architecture: "yolo11n", framework: "Ultralytics", format: "PYTORCH", classMapping: [{ index: 0, name: "forklift" }], description: null, tags: [], configuration: { epochs: 50 }, provenance: null, trainingStartedAt: null, durationSeconds: null, epochsCompleted: 50 }, artifacts: [{ path: "weights/model.pt", sha256: digest(weights), bytes: weights.length }], ...overrides };
  const zip = new AdmZip(); zip.addFile("package.json", Buffer.from(JSON.stringify(manifest))); zip.addFile("weights/model.pt", weights);
  return zip.toBuffer();
}
describe("portable model package", () => {
  it("accepts a minimal portable package with an ordered class mapping", () => { const result = inspectModelPackage(packageBytes()); expect(result.manifest.model.classMapping).toEqual([{ index: 0, name: "forklift" }]); });
  it("rejects changed weights, missing weights and traversal entries", () => {
    expect(() => inspectModelPackage(packageBytes({ artifacts: [{ path: "weights/model.pt", sha256: "0".repeat(64), bytes: 19 }] }))).toThrow(/Checksum mismatch/);
    try { inspectModelPackage(packageBytes({ artifacts: [{ path: "weights/model.pt", sha256: "0".repeat(64), bytes: 19 }] })); } catch (error) { expect(error).toMatchObject({ code: "PACKAGE_CHECKSUM_MISMATCH" }); }
    expect(() => inspectModelPackage(Buffer.from("invalid zip"))).toThrow(expect.objectContaining({ code: "PACKAGE_ZIP_INVALID" }));
    const missing = new AdmZip(); missing.addFile("package.json", Buffer.from(JSON.stringify({ schemaVersion: 1 }))); expect(() => inspectModelPackage(missing.toBuffer())).toThrow();
    const malicious = new AdmZip(packageBytes()); malicious.addFile("../outside.txt", Buffer.from("x")); expect(() => inspectModelPackage(malicious.toBuffer())).toThrow(/unexpected/);
  });
});
describe("management migration", () => {
  it("adds nullable metadata and archive fields without changing existing IDs", () => {
    const db = new Database(":memory:");
    try {
      const root = path.resolve("prisma/migrations");
      const migrations = readdirSync(root).filter((name) => /^\d/.test(name)).sort();
      for (const name of migrations.slice(0, -1)) db.exec(readFileSync(path.join(root, name, "migration.sql"), "utf8"));
      db.exec("INSERT INTO Project (id,name,slug,status,createdAt,updatedAt) VALUES ('p','Existing','existing','ACTIVE',1,1)");
      db.exec("INSERT INTO Dataset (id,projectId,name,createdAt,updatedAt) VALUES ('d','p','Original',1,1)");
      db.exec(readFileSync(path.join(root, migrations.at(-1)!, "migration.sql"), "utf8"));
      const row = db.prepare("SELECT id,name,description,license,archivedAt FROM Dataset WHERE id='d'").get() as Record<string, unknown>;
      expect(row).toEqual({ id: "d", name: "Original", description: null, license: null, archivedAt: null });
      expect(db.pragma("quick_check", { simple: true })).toBe("ok");
    } finally { db.close(); }
  });
});
describe("storage dry run classification", () => {
  it("shows unreferenced files without altering the reference set", () => { const refs = new Set(["project/keep.pt"]); expect(orphanCandidates(["project/keep.pt", "project/old.pt"], refs)).toEqual(["project/old.pt"]); expect(refs.size).toBe(1); });
});
