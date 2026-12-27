import { describe, expect, it, vi } from "vitest";
import { EngineError, submissionErrorCode } from "@/server/ai/client";
import { POST as retry } from "@/app/api/jobs/[id]/retry/route";
import { DELETE as deleteVersion } from "@/app/api/datasets/[id]/route";

const fixture = vi.hoisted(() => ({
  projectId: "qa",
  type: "ANALYSIS",
  state: "CANCELLED",
  configurationJson: JSON.stringify({
    modelId: "qa-model", device: "cpu", imageIds: ["car", "truck"], confidence: 0.25, iou: 0.45,
    identifierConfig: { vehicleClasses: ["vehicle"], plateClasses: ["license-plate"] },
  }),
}));
vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "qa" } } }) }));
vi.mock("@/server/db/client", () => ({ db: {
  job: { findUnique: async () => fixture, count: async () => 2 },
  datasetVersion: { findUnique: async () => ({ dataset: { projectId: "qa" } }) },
  modelRecord: { count: async () => 1 },
} }));
vi.mock("@/app/api/jobs/route", () => ({ POST: async (req: Request) => Response.json(await req.json()) }));

describe("QA workflow regression cases", () => {
  it("forwards the original OCR bindings, device, thresholds and exact selection on retry", async () => {
    const response = await retry(new Request("http://localhost/api/jobs/id/retry", { method: "POST" }), { params: Promise.resolve({ id: "id" }) });
    const { modelId, imageIds, ...configuration } = JSON.parse(fixture.configurationJson);
    expect(await response.json()).toEqual({ projectId: "qa", type: "ANALYSIS", modelId, imageIds, configuration });
  });

  it("classifies current and historic connection errors without forwarding raw text", () => {
    const error = new EngineError("ENGINE_UNREACHABLE");
    expect(submissionErrorCode(error.message)).toBe("ENGINE_UNREACHABLE");
    expect(submissionErrorCode("ENGINE_TIMEOUT: private details")).toBe("ENGINE_TIMEOUT");
    expect(submissionErrorCode("arbitrary exception /private/path")).toBeNull();
  });

  it("protects a dataset version referenced by both models and jobs", async () => {
    const response = await deleteVersion(new Request("http://localhost/api/datasets/id", { method: "DELETE" }), { params: Promise.resolve({ id: "id" }) });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("1 models and 2 jobs");
  });
});
