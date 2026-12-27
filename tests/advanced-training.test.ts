import { describe, expect, it } from "vitest";
import { baseModelCatalogSchema, trainingConfigurationSchema, trainingPreflightSchema } from "@/server/ai/contracts";

const legacy = { architecture: "yolo11n", epochs: 3, imgsz: 640, batch: 8, workers: 2, device: "cuda", amp: true, patience: 15, seed: 42 };

describe("advanced training contracts", () => {
  it("expands a legacy job into explicit effective Ultralytics defaults", () => {
    const config = trainingConfigurationSchema.parse(legacy);
    expect(config.init_mode).toBe("pretrained");
    expect(config.optimizer).toBe("auto");
    expect(config.lr0).toBe(0.01);
    expect(config.cache).toBe("none");
    expect(config.deterministic).toBe(true);
  });
  it("accepts every supported detection variant and rejects unsupported or inert settings", () => {
    for (const architecture of ["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"])
      expect(trainingConfigurationSchema.parse({ ...legacy, architecture }).architecture).toBe(architecture);
    expect(trainingConfigurationSchema.safeParse({ ...legacy, architecture: "yolo11n-seg" }).success).toBe(false);
    expect(trainingConfigurationSchema.safeParse({ ...legacy, optimizer: "not-an-optimizer" }).success).toBe(false);
    expect(trainingConfigurationSchema.safeParse({ ...legacy, imgsz: 641 }).success).toBe(false);
    expect(trainingConfigurationSchema.safeParse({ ...legacy, mosaic: 1.5 }).success).toBe(false);
  });
  it("keeps published catalog measurements distinct from local preflight results", () => {
    const catalog = baseModelCatalogSchema.parse({ models: [{ id: "yolo11n", name: "YOLO11N", architecture: "yolo11n", variant: "Nano",
      usage: "Small", parametersMillions: 2.6, cocoMap5095: 39.5, flopsBillions: 6.5, bytes: 5613764, referenceResolution: 640,
      benchmarkDataset: "COCO val2017, 80 classes", pretrainedDataset: "COCO, 80 classes", benchmarkSource: "https://docs.ultralytics.com/models/yolo11/",
      sourceUrl: "https://github.com/ultralytics/assets/releases/download/v8.3.0/yolo11n.pt", release: "v8.3.0",
      licenseUrl: "https://www.ultralytics.com/license", task: "detect", engineSupported: true, state: "not-installed" }] });
    expect(catalog.models[0].state).toBe("not-installed");
    expect(trainingPreflightSchema.parse({ ready: false, errors: ["CUDA unavailable"], warnings: ["Small dataset"],
      dataset: { names: ["forklift"], imageCounts: { train: 1, val: 1 }, annotationCounts: { train: 1, val: 1 }, normalizedYamlAvailable: true },
      hardware: { device: "cuda", freeBytes: 10_000 } }).ready).toBe(false);
  });
});
