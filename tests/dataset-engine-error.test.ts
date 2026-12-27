import { describe, expect, it, vi } from "vitest";
vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "fictional" } } }) }));
vi.mock("@/server/db/client", () => ({ db: { datasetVersion: { findUnique: vi.fn(async () => ({ storageKey: "fixture" })), update: vi.fn() } } }));
vi.mock("@/server/datasets/explorer", () => ({ splitDirectories: vi.fn(async () => ({})) }));
vi.mock("@/server/ai/client", async (importOriginal) => { const original = await importOriginal<typeof import("@/server/ai/client")>(); return { ...original, aiEngine: { validateDataset: vi.fn() } }; });
import { EngineError, aiEngine } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { splitDirectories } from "@/server/datasets/explorer";
import { PATCH } from "@/app/api/datasets/[id]/route";
describe("dataset engine failure", () => {
  it("returns the engine failure without changing the existing dataset state", async () => {
    vi.mocked(aiEngine.validateDataset).mockRejectedValue(new EngineError("ENGINE_TIMEOUT"));
    const response = await PATCH(new Request("http://localhost/api/datasets/fixture", { method: "PATCH", body: JSON.stringify({ revalidate: true }) }), { params: Promise.resolve({ id: "fixture" }) });
    expect(response.status).toBe(504); expect(await response.json()).toMatchObject({ code: "ENGINE_TIMEOUT" }); expect(db.datasetVersion.update).not.toHaveBeenCalled();
  });
  it("records an invalid split without exposing exception details", async () => {
    vi.mocked(splitDirectories).mockRejectedValueOnce(new Error("SECRET /private/path"));
    vi.mocked(db.datasetVersion.update).mockResolvedValueOnce({} as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await PATCH(new Request("http://localhost/api/datasets/fixture", { method: "PATCH", body: JSON.stringify({ revalidate: true }) }), { params: Promise.resolve({ id: "fixture" }) });
    expect(response.status).toBe(200);
    const update = vi.mocked(db.datasetVersion.update).mock.calls.at(-1)?.[0];
    expect(update?.data.status).toBe("INVALID");
    expect(JSON.stringify(update)).not.toMatch(/SECRET|private\/path/);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/SECRET|private\/path/);
    log.mockRestore();
  });
});
