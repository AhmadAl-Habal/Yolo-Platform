import { createHash } from "node:crypto";
import AdmZip from "adm-zip";
import { expect, it, vi } from "vitest";
import { inspectModelPackage } from "@/server/models/portable-package";
import { POST } from "@/app/api/jobs/route";

const { create, submit } = vi.hoisted(() => ({ create: vi.fn(async () => ({ id: "qa-job" })), submit: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "qa" } }) }, $context: { isTrustedOrigin: () => true } } }));
vi.mock("@/server/models/readiness", () => ({ verifyTrustedModel: async () => ({ ready: true }) }));
vi.mock("@/server/ai/client", async (original) => ({ ...await original<typeof import("@/server/ai/client")>(), aiEngine: { submitInference: submit } }));
vi.mock("@/server/db/client", () => ({ db: {
  project: { findUnique: async () => ({ id: "qa", status: "ACTIVE" }) },
  modelRecord: { findUnique: async () => ({ id: "m", projectId: "qa", name: "QA", status: "VALIDATED", classMappingJson: "[]", artifactKey: "qa/test.pt" }) },
  libraryImage: { findMany: async () => [{ id: "a", storageKey: "qa/a.jpg" }, { id: "b", storageKey: "qa/b.jpg" }] },
  job: { create },
} }));

const predict = (imageIds: string[]) => POST(new Request("http://localhost/api/jobs", {
  method: "POST", headers: { origin: "http://localhost", "content-type": "application/json" },
  body: JSON.stringify({ projectId: "qa", type: "ANALYSIS", modelId: "m", imageIds, configuration: { confidence: 0.25, iou: 0.45, device: "cpu" } }),
}));

it("rejects duplicate prediction IDs before creating a job", async () => {
  vi.clearAllMocks();
  expect((await predict(["a", "b", "a"])).status).toBe(400);
  expect(create).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
});

it("keeps selected order and pairs each image ID with the right library key", async () => {
  vi.clearAllMocks();
  expect((await predict(["b", "a"])).status).toBe(202);
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ imageIds: ["b", "a"], imageKeys: ["qa/b.jpg", "qa/a.jpg"] }));
});

it("requires one checksum per packaged artifact even if manifest length matches", () => {
  const bytes = Buffer.from("placeholder");
  const artifact = { path: "weights/model.pt", bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
  const zip = new AdmZip();
  zip.addFile(artifact.path, bytes);
  zip.addFile("plots/results.png", Buffer.from("unlisted"));
  zip.addFile("package.json", Buffer.from(JSON.stringify({ schemaVersion: 1, model: { name: "QA", version: "1", architecture: "yolo11n", framework: null, format: "PYTORCH", classMapping: [{ index: 0, name: "sample" }], description: null, tags: [], configuration: {}, provenance: null, trainingStartedAt: null, durationSeconds: null, epochsCompleted: null }, artifacts: [artifact, artifact] })));
  expect(() => inspectModelPackage(zip.toBuffer())).toThrow(/duplicate/i);
});
