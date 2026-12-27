import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { verifyTrustedModel } from "@/server/models/readiness";

let root = "";
const previous = process.env.STORAGE_ROOT;
afterEach(async () => { if (root) await rm(root, { recursive: true, force: true }); root = ""; if (previous === undefined) delete process.env.STORAGE_ROOT; else process.env.STORAGE_ROOT = previous; });
describe("trusted model readiness", () => {
  it("requires a local manifest, matching checksum and class mapping before inference", async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "localvision-model-")); process.env.STORAGE_ROOT = root;
    const directory = path.join(root, "models", "project"); await mkdir(directory, { recursive: true });
    const artifact = path.join(directory, "model.pt"), bytes = Buffer.from("trusted test fixture");
    const mapping = [{ index: 0, name: "helmet" }];
    const model = { projectId: "project", status: "VALIDATED", format: "PYTORCH", artifactKey: "project/model.pt", architecture: "yolo11n", classMappingJson: JSON.stringify(mapping) };
    await writeFile(artifact, bytes);
    expect(await verifyTrustedModel(model)).toMatchObject({ ready: false, code: "MODEL_ARTIFACT_MISSING" });
    await writeFile(`${artifact}.manifest.json`, JSON.stringify({ format: "PYTORCH", architecture: "yolo11n", sha256: createHash("sha256").update(bytes).digest("hex"), classMapping: mapping }));
    expect((await verifyTrustedModel(model)).ready).toBe(true);
    await writeFile(artifact, "tampered");
    expect(await verifyTrustedModel(model)).toMatchObject({ label: "Failed validation", code: "MODEL_MANIFEST_INVALID" });
    expect((await verifyTrustedModel({ ...model, status: "REGISTERED" })).ready).toBe(false);
    expect((await verifyTrustedModel({ ...model, artifactKey: "other/model.pt" })).ready).toBe(false);
  });
});
