import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const count = vi.fn(async () => 0);
  const knowledgeCount = vi.fn(async () => 0);
  const project = { findUnique: vi.fn(async () => ({ id: "p", name: "Existing" })), delete: vi.fn(async () => ({})) };
  const activity = { updateMany: vi.fn(async () => ({})) };
  const db = { project, activity, dataset: { count }, modelRecord: { count }, libraryImage: { count }, job: { count }, objectClass: { count }, imageSource: { count }, imageBatch: { count }, knowledgeField: { count }, knowledgeEntry: { count: knowledgeCount }, classKnowledgeAssociation: { count }, $transaction: vi.fn(async (run: (tx: unknown) => Promise<unknown>) => run(db)) };
  return { count, knowledgeCount, db };
});
vi.mock("@/server/db/client", () => ({ db: mocks.db }));
vi.mock("@/server/activity", () => ({ recordActivity: vi.fn(async () => undefined) }));
import { deleteProject } from "@/server/projects/service";

beforeEach(() => { mocks.count.mockReset().mockResolvedValue(0); mocks.knowledgeCount.mockReset().mockResolvedValue(0); mocks.db.project.delete.mockClear(); mocks.db.activity.updateMany.mockClear(); });
describe("dependency-safe project deletion", () => {
  it("rejects a wrong confirmation name", async () => { await expect(deleteProject("p", "Wrong")).rejects.toThrow(/exact project name/); expect(mocks.db.project.delete).not.toHaveBeenCalled(); });
  it("never cascades a project that has resources", async () => { mocks.count.mockResolvedValueOnce(1); await expect(deleteProject("p", "Existing")).rejects.toThrow(/associated resources/); expect(mocks.db.project.delete).not.toHaveBeenCalled(); });
  it("preserves knowledge records even when other resources are absent", async () => { mocks.knowledgeCount.mockResolvedValueOnce(1); await expect(deleteProject("p", "Existing")).rejects.toThrow(/associated resources/); expect(mocks.db.project.delete).not.toHaveBeenCalled(); });
  it("preserves activity before deleting an empty project", async () => { await deleteProject("p", "Existing"); expect(mocks.db.activity.updateMany).toHaveBeenCalledWith({ where: { projectId: "p" }, data: { projectId: null } }); expect(mocks.db.project.delete).toHaveBeenCalledWith({ where: { id: "p" } }); });
});
