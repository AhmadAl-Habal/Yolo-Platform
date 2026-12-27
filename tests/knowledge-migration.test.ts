import { readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { expect, it } from "vitest";

it("copies legacy class knowledge without changing its original row or ID", () => {
  const database = new Database(":memory:");
  try {
    for (const name of ["20261214205631_phase2_platform_core", "20261214215942_phase3_job_foundation", "20261214230000_init", "20261221060000_training_job_name", "20261221180000_platform_management"]) {
      database.exec(readFileSync(path.join(process.cwd(), "prisma", "migrations", name, "migration.sql"), "utf8"));
    }
    database.exec("INSERT INTO Project (id, name, slug, updatedAt) VALUES ('project', 'Example', 'example', CURRENT_TIMESTAMP)");
    database.exec("INSERT INTO ObjectClass (id, projectId, stableKey, displayName, updatedAt) VALUES ('class', 'project', 'stable-class', 'Forklift', CURRENT_TIMESTAMP)");
    database.exec("INSERT INTO KnowledgeRecord (id, objectClassId, valuesJson, updatedAt) VALUES ('legacy', 'class', '{\"use\":\"lifting\"}', CURRENT_TIMESTAMP)");
    database.exec("INSERT INTO KnowledgeField (id, projectId, key, label, type, updatedAt) VALUES ('field', 'project', 'use', 'Use', 'TEXT', CURRENT_TIMESTAMP)");
    for (const name of ["20261222145557_knowledge_base_linking", "20261222150000_knowledge_model_class_map"]) database.exec(readFileSync(path.join(process.cwd(), "prisma", "migrations", name, "migration.sql"), "utf8"));
    expect(database.pragma("quick_check", { simple: true })).toBe("ok");
    expect(database.prepare("SELECT id, valuesJson FROM KnowledgeRecord").get()).toEqual({ id: "legacy", valuesJson: '{"use":"lifting"}' });
    expect(database.prepare("SELECT id, projectId, name, valuesJson FROM KnowledgeEntry").get()).toEqual({ id: "legacy", projectId: "project", name: "Forklift", valuesJson: '{"use":"lifting"}' });
    expect(database.prepare("SELECT classId, recordId FROM ClassKnowledgeAssociation").get()).toEqual({ classId: "class", recordId: "legacy" });
    expect(database.prepare("SELECT key, label, type FROM KnowledgeField").get()).toEqual({ key: "use", label: "Use", type: "TEXT" });
  } finally { database.close(); }
});
