import { describe, expect, it } from "vitest";
import { boxesAtPoint, filterVisionBoxes, fitScale, imagePointFromViewport, nextOverlappingBox, yoloToPixels, zoomAtPointer, type VisionBox } from "@/lib/vision-viewer";
import { projectSlug, validProjectSlug } from "@/lib/project-slug";
import { labelPath, validDatasetRelative } from "@/server/datasets/explorer";
import { quickTestConfig, quickTestInput, shouldCleanupQuickTest } from "@/server/quick-test";

const boxes: VisionBox[] = [
  { id: "image:1", classIndex: 0, className: "helmet", color: "#2563eb", confidence: 0.9, xyxy: [100, 100, 500, 300] },
  { id: "image:2", classIndex: 1, className: "vest", color: "#dc2626", confidence: 0.4, xyxy: [150, 150, 250, 250] },
];
describe("vision geometry and selection", () => {
  it("converts normalized YOLO boxes on landscape and portrait images", () => {
    expect(yoloToPixels(0.5, 0.5, 0.25, 0.5, 800, 400)).toEqual([300, 100, 500, 300]);
    expect(yoloToPixels(0.5, 0.5, 0.25, 0.5, 400, 800)).toEqual([150, 200, 250, 600]);
    expect(fitScale(800, 400, 400, 400)).toBe(0.5);
    expect(fitScale(400, 800, 400, 400)).toBe(0.5);
  });
  it("keeps the image point under the pointer during zoom", () => {
    const first = { zoom: 1, x: 0, y: 0 };
    const next = zoomAtPointer(first, 2, 0.5, 800, 400, 500, 400, 130, 120);
    const beforeX = (130 - (500 - 800 * 0.5) / 2) / 0.5;
    const afterX = (130 - ((500 - 800 * 1) / 2 + next.x)) / 1;
    expect(afterX).toBeCloseTo(beforeX);
  });
  it("cycles overlapping detections and applies class, confidence and visibility filters", () => {
    const overlap = boxesAtPoint(boxes, 200, 200);
    expect(overlap.map((box) => box.id)).toEqual(["image:2", "image:1"]);
    expect(nextOverlappingBox(overlap, null)?.id).toBe("image:2");
    expect(nextOverlappingBox(overlap, "image:2")?.id).toBe("image:1");
    expect(filterVisionBoxes(boxes, { className: "helmet", minimumConfidence: 0.5 })).toEqual([boxes[0]]);
    expect(filterVisionBoxes(boxes, { hiddenIds: new Set(["image:1"]) })).toEqual([boxes[1]]);
  });
  it("maps a selected image coordinate back through fit, pan, zoom and resized viewports", () => {
    for (const [imageWidth, imageHeight, viewportWidth, viewportHeight, zoom, panX, panY] of [
      [800, 400, 400, 400, 1, 0, 0], [400, 800, 300, 600, 2, -35, 41],
      [800, 400, 1200, 700, 3, 120, -65], [400, 800, 1400, 900, 1, 0, 0],
    ]) {
      const scale = fitScale(imageWidth, imageHeight, viewportWidth, viewportHeight) * zoom;
      const left = (viewportWidth - imageWidth * scale) / 2 + panX;
      const top = (viewportHeight - imageHeight * scale) / 2 + panY;
      const expected = { x: imageWidth * 0.4, y: imageHeight * 0.6 };
      const actual = imagePointFromViewport(left + expected.x * scale, top + expected.y * scale, left, top, scale);
      expect(actual.x).toBeCloseTo(expected.x);
      expect(actual.y).toBeCloseTo(expected.y);
    }
  });
});
describe("portable inputs and temporary lifecycle", () => {
  it("generates valid stable project identifiers for Arabic and English names", () => {
    expect(projectSlug("Construction PPE")).toBe("construction-ppe");
    expect(projectSlug("شبكات عصبونية")).toBe(projectSlug("شبكات عصبونية"));
    expect(validProjectSlug(projectSlug("شبكات عصبونية"))).toBe(true);
  });
  it("maps both supported YOLO layouts and rejects dataset path escapes", () => {
    expect(labelPath("train/images/a.jpg")).toBe("train/labels/a.txt");
    expect(labelPath("images/valid/a.png")).toBe("labels/valid/a.txt");
    expect(validDatasetRelative("images/train/a.jpg")).toBe(true);
    expect(validDatasetRelative("../train/images/a.jpg")).toBe(false);
    expect(validDatasetRelative("images/../../secret.jpg")).toBe(false);
    expect(validDatasetRelative("C:\\secret.jpg")).toBe(false);
  });
  it("validates Quick Test settings and only cleans old terminal unsaved jobs", () => {
    expect(quickTestInput.safeParse({ modelId: "model", confidence: "0.25", iou: "0.7", device: "cpu" }).success).toBe(true);
    expect(quickTestInput.safeParse({ modelId: "model", confidence: "0", iou: "0.7", device: "cpu" }).success).toBe(false);
    const config = JSON.stringify({ quickTest: true, saved: false, modelId: "m", imageIds: ["i"], confidence: 0.25, iou: 0.7, device: "cpu" });
    const old = new Date("2025-01-01T00:00:00Z"), now = new Date("2025-01-03T00:00:00Z");
    expect(quickTestConfig(config)?.saved).toBe(false);
    expect(shouldCleanupQuickTest(config, "COMPLETED", old, now)).toBe(true);
    expect(shouldCleanupQuickTest(config, "RUNNING", old, now)).toBe(false);
    expect(shouldCleanupQuickTest(config.replace('"saved":false', '"saved":true'), "COMPLETED", old, now)).toBe(false);
  });
});
