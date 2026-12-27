import { describe, expect, it } from "vitest";
import { defaultPredictionDevice, modelClassNames, predictionBlockReason, predictionSelectionError } from "../src/lib/model-prediction";
import { validUpload } from "../src/components/ui/file-dropzone";

describe("prediction selection", () => {
  it("chooses CUDA only when the engine reports it available", () => {
    expect(defaultPredictionDevice(true)).toBe("cuda");
    expect(defaultPredictionDevice(false)).toBe("cpu");
    expect(defaultPredictionDevice(null)).toBe("cpu");
  });
  it("exposes only names present in a model mapping", () => {
    expect(modelClassNames('[{"index":0,"name":"vehicle"},{"index":1,"name":"license-plate"}]')).toEqual(["vehicle", "license-plate"]);
    expect(modelClassNames('[{"name":" "},{"name":4},null,{"name":" car "}]')).toEqual(["car"]);
    expect(modelClassNames('{bad json')).toEqual([]);
  });
  it("requires between one and 100 combined library and uploaded images", () => {
    expect(predictionSelectionError(0, 0)).toMatch(/at least one/i);
    expect(predictionSelectionError(1, 0)).toBeNull();
    expect(predictionSelectionError(40, 60)).toBeNull();
    expect(predictionSelectionError(40, 61)).toMatch(/100/);
  });
  it("explains each real submission blocker and accepts new files without library selections", () => {
    const ready = { projectId: "project", modelId: "model", existingCount: 0, newCount: 1, engine: "ready" as const, busy: false, awaitingJob: false };
    expect(predictionBlockReason(ready)).toBeNull();
    expect(predictionBlockReason({ ...ready, newCount: 10, existingCount: 1 })).toBeNull();
    expect(predictionBlockReason({ ...ready, projectId: "" })).toMatch(/project/i);
    expect(predictionBlockReason({ ...ready, modelId: "" })).toMatch(/model/i);
    expect(predictionBlockReason({ ...ready, newCount: 0 })).toMatch(/image/i);
    expect(predictionBlockReason({ ...ready, engine: "offline" })).toMatch(/offline/i);
    expect(predictionBlockReason({ ...ready, busy: true })).toMatch(/progress/i);
    expect(predictionBlockReason({ ...ready, awaitingJob: true })).toMatch(/finish/i);
    expect(predictionBlockReason({ ...ready, newCount: 101 })).toMatch(/100/);
  });
  it("rejects files with unsupported MIME types or over the size limit", () => {
    expect(validUpload({ name: "image.jpg", type: "image/jpeg", size: 25 }, "image/jpeg,image/png", 25)).toBe(true);
    expect(validUpload({ name: "image.jpg", type: "image/jpeg", size: 26 }, "image/jpeg,image/png", 25)).toBe(false);
    expect(validUpload({ name: "empty.jpg", type: "image/jpeg", size: 0 }, "image/jpeg,image/png", 25)).toBe(false);
    expect(validUpload({ name: "not-image.exe", type: "application/octet-stream", size: 1 }, "image/jpeg,image/png", 25)).toBe(false);
  });
});
