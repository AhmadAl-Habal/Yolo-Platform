export type VisionBox = { id: string; classIndex: number; className: string; color: string; xyxy: [number, number, number, number]; confidence?: number | null };
export type VisionImage = { id: string; name: string; src: string; width: number; height: number; split?: string; source?: string; durationMs?: number | null; boxes: VisionBox[]; annotatedSrc?: string | null };

/** The listener is local to the image canvas, so inspector and page scrolling remain native. */
export function bindCanvasWheel(element: HTMLElement, onZoom: (event: WheelEvent) => void): () => void {
  const handler = (event: WheelEvent) => {
    if (event.cancelable) event.preventDefault();
    onZoom(event);
  };
  element.addEventListener("wheel", handler, { passive: false });
  return () => element.removeEventListener("wheel", handler);
}

export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1);
  return Math.exp(-Math.max(-240, Math.min(240, pixels)) * 0.0015);
}

export function boxFillOpacity(percent: number): number {
  return Number.isFinite(percent) ? Math.max(0, Math.min(80, percent)) / 100 : 0;
}

export function isDrag(startX: number, startY: number, x: number, y: number): boolean {
  return Math.hypot(x - startX, y - startY) > 3;
}

export function labelPlacement(box: VisionBox, text: string, scale: number, width: number, height: number) {
  const labelWidth = Math.min(width, Math.max(1, (text.length * 7 + 10) / scale));
  const labelHeight = Math.min(height, 20 / scale);
  const x = Math.max(0, Math.min(box.xyxy[0], width - labelWidth));
  const y = Math.max(0, Math.min(box.xyxy[1] >= labelHeight ? box.xyxy[1] - labelHeight : box.xyxy[1], height - labelHeight));
  return { x, y, width: labelWidth, height: labelHeight };
}

export function yoloToPixels(x: number, y: number, width: number, height: number, imageWidth: number, imageHeight: number): [number, number, number, number] {
  return [(x - width / 2) * imageWidth, (y - height / 2) * imageHeight, (x + width / 2) * imageWidth, (y + height / 2) * imageHeight];
}
export function fitScale(imageWidth: number, imageHeight: number, viewportWidth: number, viewportHeight: number): number {
  return Math.min(viewportWidth / imageWidth, viewportHeight / imageHeight);
}
export function imagePointFromViewport(x: number, y: number, left: number, top: number, scale: number) {
  return { x: (x - left) / scale, y: (y - top) / scale };
}
export function zoomAtPointer(current: { zoom: number; x: number; y: number }, nextZoom: number, fit: number, imageWidth: number, imageHeight: number, viewportWidth: number, viewportHeight: number, pointerX: number, pointerY: number) {
  const oldScale = fit * current.zoom, newScale = fit * nextZoom;
  const oldLeft = (viewportWidth - imageWidth * oldScale) / 2 + current.x;
  const oldTop = (viewportHeight - imageHeight * oldScale) / 2 + current.y;
  const imageX = (pointerX - oldLeft) / oldScale, imageY = (pointerY - oldTop) / oldScale;
  return { zoom: nextZoom, x: pointerX - imageX * newScale - (viewportWidth - imageWidth * newScale) / 2, y: pointerY - imageY * newScale - (viewportHeight - imageHeight * newScale) / 2 };
}
export function boxesAtPoint(boxes: VisionBox[], x: number, y: number): VisionBox[] {
  return boxes.filter((box) => x >= box.xyxy[0] && x <= box.xyxy[2] && y >= box.xyxy[1] && y <= box.xyxy[3]).sort((a, b) => ((a.xyxy[2] - a.xyxy[0]) * (a.xyxy[3] - a.xyxy[1])) - ((b.xyxy[2] - b.xyxy[0]) * (b.xyxy[3] - b.xyxy[1])));
}
export function nextOverlappingBox(boxes: VisionBox[], currentId: string | null): VisionBox | null {
  if (!boxes.length) return null;
  const current = boxes.findIndex((box) => box.id === currentId);
  return boxes[(current + 1) % boxes.length];
}
export function filterVisionBoxes(boxes: VisionBox[], options: { className?: string; minimumConfidence?: number; search?: string; hiddenIds?: ReadonlySet<string> }): VisionBox[] {
  const search = options.search?.trim().toLowerCase() ?? "";
  return boxes.filter((box) => (!options.className || box.className === options.className) && (box.confidence == null || box.confidence >= (options.minimumConfidence ?? 0)) && (!search || box.className.toLowerCase().includes(search) || String(box.classIndex).includes(search) || box.id.split(":").at(-1)?.includes(search)) && !options.hiddenIds?.has(box.id));
}
