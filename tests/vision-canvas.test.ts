/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { bindCanvasWheel, boxFillOpacity, isDrag, labelPlacement, wheelZoomFactor, type VisionBox } from "@/lib/vision-viewer";

describe("vision canvas interactions", () => {
  it("cancels wheel scrolling on the canvas but leaves outside controls alone and removes its listener", () => {
    const page = document.createElement("div"), canvas = document.createElement("div"), inspector = document.createElement("div");
    page.append(canvas, inspector);
    const zoom = vi.fn(), unbind = bindCanvasWheel(canvas, zoom);
    const overCanvas = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100 });
    canvas.dispatchEvent(overCanvas);
    expect(overCanvas.defaultPrevented).toBe(true);
    expect(zoom).toHaveBeenCalledOnce();
    const overInspector = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 100 });
    inspector.dispatchEvent(overInspector);
    expect(overInspector.defaultPrevented).toBe(false);
    expect(zoom).toHaveBeenCalledOnce();
    unbind();
    const afterCleanup = new WheelEvent("wheel", { bubbles: true, cancelable: true });
    canvas.dispatchEvent(afterCleanup);
    expect(afterCleanup.defaultPrevented).toBe(false);
  });
  it("supports smooth bounded wheel increments and 0–80 percent fill", () => {
    expect(wheelZoomFactor(-50, 0)).toBeGreaterThan(1);
    expect(wheelZoomFactor(50, 0)).toBeLessThan(1);
    expect(wheelZoomFactor(100000, 0)).toBe(wheelZoomFactor(240, 0));
    expect(boxFillOpacity(0)).toBe(0);
    expect(boxFillOpacity(20)).toBe(0.2);
    expect(boxFillOpacity(100)).toBe(0.8);
    expect(boxFillOpacity(Number.NaN)).toBe(0);
    expect(isDrag(0, 0, 2, 2)).toBe(false);
    expect(isDrag(0, 0, 3, 3)).toBe(true);
  });
  it("keeps labels in landscape and portrait image bounds even near edges", () => {
    const box: VisionBox = { id: "1", classIndex: 0, className: "vehicle", color: "#111111", xyxy: [780, 0, 800, 20] };
    for (const [width, height, scale] of [[800, 400, 0.5], [400, 800, 2], [50, 100, 0.2]]) {
      const label = labelPlacement(box, "vehicle 99%", scale, width, height);
      expect(label.x).toBeGreaterThanOrEqual(0);
      expect(label.y).toBeGreaterThanOrEqual(0);
      expect(label.x + label.width).toBeLessThanOrEqual(width);
      expect(label.y + label.height).toBeLessThanOrEqual(height);
    }
  });
});
