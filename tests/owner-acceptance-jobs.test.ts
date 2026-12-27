import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/jobs/route";

const { submitInference, create, prepareTraining, submitTraining } = vi.hoisted(() => ({
  submitInference: vi.fn(), create: vi.fn(async ({ data }) => ({ ...data, id: "job" })),
  prepareTraining: vi.fn(), submitTraining: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "qa" } }) }, $context: { isTrustedOrigin: (value: string) => value === "http://localhost" } } }));
vi.mock("@/server/db/client", () => ({ db: {
  project: { findUnique: async () => ({ id: "qa", status: "ACTIVE" }) },
  modelRecord: { findUnique: async () => ({ id: "model", name: "QA model", projectId: "qa", status: "VALIDATED", artifactKey: "model.pt", classMappingJson: '[{"name":"car"},{"name":"plate"}]' }) },
  libraryImage: { findMany: async () => [{ id: "b", storageKey: "b.jpg" }, { id: "a", storageKey: "a.jpg" }] },
  job: { create },
} }));
vi.mock("@/server/ai/client", () => ({ aiEngine: { submitInference, submitTraining }, EngineError: class extends Error {} }));
vi.mock("@/server/training/prepare", () => ({ prepareTraining, TrainingPreparationError: class extends Error {} }));
vi.mock("@/server/ai/sync", () => ({ syncJob: vi.fn() }));
vi.mock("@/server/models/readiness", () => ({ verifyTrustedModel: async () => ({ ready: true }) }));

function post(configuration: object, type = "ANALYSIS") {
  return POST(new Request("http://localhost/api/jobs", { method: "POST", headers: { origin: "http://localhost" },
    body: JSON.stringify({ type, name: "QA", projectId: "qa", datasetVersionId: "v", modelId: "model", imageIds: ["a", "b"], configuration }) }));
}
it("applies missing prediction defaults on the server, accepts explicit overrides and preserves image order", async () => {
  expect((await post({ device: "cpu" })).status).toBe(202);
  expect(submitInference).toHaveBeenCalledWith(expect.objectContaining({ confidence: .25, iou: .45, imageKeys: ["a.jpg", "b.jpg"] }));
  expect((await post({ device: "cpu", confidence: .4, iou: .85 })).status).toBe(202);
  expect(submitInference).toHaveBeenLastCalledWith(expect.objectContaining({ confidence: .4, iou: .85 }));
  const bad = await post({ device: "cpu", identifierConfig: { plateClasses: ["Plate"], vehicleClasses: ["car"] } });
  expect(bad.status).toBe(400); expect((await bad.json()).code).toBe("QUICK_IDENTIFIER_INVALID");
  expect(submitInference).toHaveBeenCalledTimes(2);
});
it("returns actionable diagnostics when a repeated training preflight stops creation", async () => {
  create.mockClear();
  prepareTraining.mockResolvedValue({ preflight: { ready: false, errors: ["private debug"], errorCodes: ["CUDA_UNAVAILABLE"], warnings: [] } });
  const response = await post({ device: "cuda" }, "TRAINING");
  expect(response.status).toBe(422);
  const body = await response.json();
  expect(body.preflight.errorCodes).toEqual(["CUDA_UNAVAILABLE"]);
  expect(JSON.stringify(body)).not.toContain("private debug");
  expect(create).not.toHaveBeenCalled(); expect(submitTraining).not.toHaveBeenCalled();
});
