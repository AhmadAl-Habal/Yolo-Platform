import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "fictional-admin" } } }) }));
vi.mock("@/server/ai/client", async (importOriginal) => { const original = await importOriginal<typeof import("@/server/ai/client")>(); return { ...original, aiEngine: { baseModels: vi.fn(), installBaseModel: vi.fn(), cancelBaseModel: vi.fn(), removeBaseModel: vi.fn() } }; });
vi.mock("@/server/training/prepare", async (importOriginal) => { const original = await importOriginal<typeof import("@/server/training/prepare")>(); return { ...original, prepareTraining: vi.fn() }; });
import { aiEngine, EngineError } from "@/server/ai/client";
import { prepareTraining } from "@/server/training/prepare";
import { GET as catalog } from "@/app/api/base-models/route";
import { POST as baseAction } from "@/app/api/base-models/[id]/route";
import { POST as preflight } from "@/app/api/training/preflight/route";

beforeEach(() => { vi.clearAllMocks(); });
describe("engine error API contracts", () => {
  it("returns a safe structured catalog and installation failure", async () => {
    vi.mocked(aiEngine.baseModels).mockRejectedValue(new EngineError("ENGINE_AUTH_FAILED"));
    const response = await catalog(new Request("http://localhost/api/base-models"));
    expect(response.status).toBe(502); expect(await response.json()).toMatchObject({ code: "ENGINE_AUTH_FAILED" });
    vi.mocked(aiEngine.installBaseModel).mockRejectedValue(new EngineError("ENGINE_CONFLICT"));
    const result = await baseAction(new Request("http://localhost/api/base-models/yolo11n", { method: "POST", body: JSON.stringify({ action: "install" }) }), { params: Promise.resolve({ id: "yolo11n" }) });
    expect(result.status).toBe(409); expect(await result.json()).toMatchObject({ code: "ENGINE_CONFLICT" });
  });
  it("returns a preflight engine error rather than a successful preflight", async () => {
    vi.mocked(prepareTraining).mockRejectedValue(new EngineError("ENGINE_TIMEOUT"));
    const response = await preflight(new Request("http://localhost/api/training/preflight", { method: "POST", body: JSON.stringify({ projectId: "project", datasetVersionId: "dataset", configuration: {} }) }));
    expect(response.status).toBe(504); expect(await response.json()).toMatchObject({ code: "ENGINE_TIMEOUT" });
  });
});
