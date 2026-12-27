import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";

vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "qa-fixture" } } }) }));

describe("Knowledge Base CSV route with an isolated SQLite database", () => {
  let db: typeof import("@/server/db/client").db;
  let route: typeof import("@/app/api/projects/[id]/knowledge/route");
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const post = (id: string, body: object) => route.POST(new Request(`http://localhost/api/projects/${id}/knowledge`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), context(id));
  beforeAll(async () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "localvision-qa-csv-"));
    const filename = path.join(directory, "fixture.db");
    const sqlite = new Database(filename);
    const root = path.resolve("prisma/migrations");
    for (const migration of readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) sqlite.exec(readFileSync(path.join(root, migration, "migration.sql"), "utf8"));
    sqlite.close();
    process.env.DATABASE_URL = `file:${filename.replaceAll("\\", "/")}`;
    ({ db } = await import("@/server/db/client"));
    route = await import("@/app/api/projects/[id]/knowledge/route");
    await db.project.createMany({ data: [{ id: "qa-csv-a", name: "Fictional A", slug: "qa-csv-a" }, { id: "qa-csv-b", name: "Fictional B", slug: "qa-csv-b" }] });
  });
  afterAll(async () => { await db?.$disconnect(); });

  it("rejects ambiguous columns and ragged rows before preview or import", async () => {
    for (const csv of ["name,identifier\nCar,QA-101,extra", "name,identifier\nCar", "name,name\nCar,Other", "name,\nCar,Unknown"]) {
      for (const action of ["csv.preview", "csv.import"]) {
        const response = await post("qa-csv-a", { action, csv });
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ code: "CSV_COLUMNS" });
      }
    }
    expect(await db.knowledgeEntry.count({ where: { projectId: "qa-csv-a" } })).toBe(0);
  });

  it("validates fields, imports atomically, rejects duplicates and isolates projects", async () => {
    expect((await post("qa-csv-a", { action: "field.create", key: "year", label: "Year", type: "INTEGER", required: true, constraints: { min: 1900, max: 2100 } })).status).toBe(201);
    const badCsv = "name,identifier,year\nFictional one,QA-100,2020\nFictional two,QA-200,not-a-year\n";
    const preview = await post("qa-csv-a", { action: "csv.preview", csv: badCsv });
    expect(preview.status).toBe(200);
    expect(await preview.json()).toMatchObject({ validCount: 1, invalidCount: 1, atomic: true });
    const rejected = await post("qa-csv-a", { action: "csv.import", csv: badCsv });
    expect(rejected.status).toBe(422);
    expect(await db.knowledgeEntry.count({ where: { projectId: "qa-csv-a" } })).toBe(0);
    const invalidQuotes = await post("qa-csv-a", { action: "csv.import", csv: 'name,identifier,year\n"Unclosed,QA-100,2020' });
    expect(invalidQuotes.status).toBe(400);
    expect(await invalidQuotes.json()).toMatchObject({ code: "CSV_QUOTING" });
    const valid = await post("qa-csv-a", { action: "csv.import", csv: "name,identifier,year\nFictional one,QA-100,2020\nFictional two,QA-200,2021\n" });
    expect(valid.status).toBe(201);
    expect(await valid.json()).toMatchObject({ created: 2, atomic: true });
    const duplicate = await post("qa-csv-a", { action: "record.create", name: "Duplicate", identifier: " qa-100 ", values: { year: 2022 } });
    expect(duplicate.status).toBe(400);
    expect(await duplicate.json()).toMatchObject({ fieldCodes: { identifier: "DUPLICATE" } });
    expect((await post("qa-csv-b", { action: "record.create", name: "Other project", identifier: "QA-100" })).status).toBe(201);
    const list = await route.GET(new Request("http://localhost/api/projects/qa-csv-a/knowledge"), context("qa-csv-a"));
    const body = await list.json();
    expect(body.total).toBe(2);
    expect(body.records.map((record: { name: string }) => record.name)).toEqual(["Fictional one", "Fictional two"]);
  }, 30000);
});
