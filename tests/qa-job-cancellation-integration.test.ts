import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import Database from "better-sqlite3";

const cancelJob = vi.fn();
vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "qa-fixture" } } }) }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));
vi.mock("@/server/ai/sync", () => ({ syncJob: vi.fn() }));
vi.mock("@/server/ai/client", () => ({ aiEngine: { cancelJob }, EngineError: class extends Error {}, engineErrorResponse: vi.fn(), engineErrorStatus: vi.fn() }));

describe("job cancellation route with isolated SQLite and a simulated engine", () => {
  let db: typeof import("@/server/db/client").db;
  let route: typeof import("@/app/api/jobs/[id]/route");
  const post = (id: string) => route.POST(new Request(`http://localhost/api/jobs/${id}`, { method: "POST" }), { params: Promise.resolve({ id }) });
  beforeAll(async () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "localvision-qa-cancel-"));
    const filename = path.join(directory, "fixture.db");
    const sqlite = new Database(filename);
    const root = path.resolve("prisma/migrations");
    for (const migration of readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) sqlite.exec(readFileSync(path.join(root, migration, "migration.sql"), "utf8"));
    sqlite.close();
    process.env.DATABASE_URL = `file:${filename.replaceAll("\\", "/")}`;
    ({ db } = await import("@/server/db/client"));
    route = await import("@/app/api/jobs/[id]/route");
    await db.project.create({ data: { id: "qa-cancel-project", name: "QA cancellation", slug: "qa-cancellation" } });
    await db.job.createMany({ data: [
      { id: "qa-active", projectId: "qa-cancel-project", type: "ANALYSIS", state: "RUNNING", configurationJson: "{}" },
      { id: "qa-offline", projectId: "qa-cancel-project", type: "ANALYSIS", state: "RUNNING", configurationJson: "{}" },
      { id: "qa-failed", projectId: "qa-cancel-project", type: "TRAINING", state: "FAILED", configurationJson: "{}" },
    ] });
  });
  afterAll(async () => { await db?.$disconnect(); });
  it("persists the engine cancellation and refuses repeat cancellation of terminal jobs", async () => {
    cancelJob.mockResolvedValueOnce({ state: "cancelled", progress: 35, finishedAt: "2026-01-01T00:00:00.000Z" });
    const response = await post("qa-active");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ state: "CANCELLED", progress: 35 });
    expect(await db.job.findUniqueOrThrow({ where: { id: "qa-active" } })).toMatchObject({ state: "CANCELLED", progress: 35 });
    expect((await post("qa-active")).status).toBe(409);
    expect((await post("qa-failed")).status).toBe(409);
    expect((await db.job.findUniqueOrThrow({ where: { id: "qa-failed" } })).state).toBe("FAILED");
    expect(cancelJob).toHaveBeenCalledTimes(1);
  });
  it("does not invent a terminal state when the engine cannot be reached", async () => {
    cancelJob.mockRejectedValueOnce(new Error("fixture engine unavailable"));
    expect((await post("qa-offline")).status).toBe(503);
    expect((await db.job.findUniqueOrThrow({ where: { id: "qa-offline" } })).state).toBe("RUNNING");
  });
});
