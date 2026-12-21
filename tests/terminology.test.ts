import { describe, expect, it } from "vitest";
import { terminology } from "@/lib/terminology";

describe("educational terminology", () => {
  it("explains every configured training control and key evaluation measure", () => {
    const keys = ["dataset", "annotation", "class", "train", "validation", "heldOutTest", "yolo", "pretrained", "epochs", "batch", "imageSize", "patience", "workers", "amp", "seed", "cuda", "cpu", "precision", "recall", "iou", "map50", "map5095", "confidence", "nms", "boundingBox", "detection", "checkpoint", "inference"] as const;
    for (const key of keys) {
      expect(terminology[key].label.length).toBeGreaterThan(1);
      expect(terminology[key].meaning.length).toBeGreaterThan(20);
      expect(terminology[key].effect.length).toBeGreaterThan(20);
    }
  });
});
