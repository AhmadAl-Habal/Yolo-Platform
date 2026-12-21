import { describe, expect, it } from "vitest";
import { parseEvaluation } from "@/lib/evaluation-data";

describe("saved evaluation parsing", () => {
  it("keeps measured scores and epoch history without inventing missing metrics", () => {
    const result = parseEvaluation({ split: "val", precision: 0.8, recall: 0.6, mAP50: 0.7, perClass: [
      { index: 0, name: "helmet", precision: 0.9, recall: 0.5, mAP50: 0.8 },
    ], trainingHistory: [
      { epoch: 1, "train/box_loss": 1.2, "val/box_loss": 1.3, "metrics/mAP50(B)": 0.25 },
    ] }, "val");
    expect(result?.scores).toEqual({ precision: 0.8, recall: 0.6, mAP50: 0.7, mAP50_95: null });
    expect(result?.perClass[0].mAP50_95).toBeNull();
    expect(result?.history[0]).toMatchObject({ epoch: 1, trainBox: 1.2, valBox: 1.3, mAP50: 0.25, recall: null });
    expect(result?.durationSeconds).toBeNull();
  });

  it("does not mix validation and held-out test splits", () => {
    expect(parseEvaluation({ split: "val", precision: 0.9 }, "test")).toBeNull();
    expect(parseEvaluation({ split: "test", precision: Number.NaN, recall: 1.2 }, "test")?.scores).toEqual({ precision: null, recall: null, mAP50: null, mAP50_95: null });
  });
});
