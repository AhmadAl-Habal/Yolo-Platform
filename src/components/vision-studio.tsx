"use client";
import { useFeature } from "@/components/optional-features";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, Eye, EyeOff, Maximize2, Minus, PanelRightClose, PanelRightOpen, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { bindCanvasWheel, boxFillOpacity, boxesAtPoint, filterVisionBoxes, fitScale, imagePointFromViewport, isDrag, labelPlacement, nextOverlappingBox, wheelZoomFactor, zoomAtPointer, type VisionImage } from "@/lib/vision-viewer";
import { useLanguage } from "@/components/language-provider";
import { formatCount } from "@/lib/i18n";
import { viewerText, type ViewerText } from "@/lib/i18n-viewer";

type ViewMode = "ground-truth" | "prediction" | "library";
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function VisionStudio({ images, mode, initialIndex = 0, preferredBoxIds, renderSelection, onSelectionChange }: { images: VisionImage[]; mode: ViewMode; initialIndex?: number; preferredBoxIds?: (string | null)[]; onSelectionChange?: () => void; renderSelection?: (box: VisionImage["boxes"][number], image: VisionImage) => ReactNode }) {
  const { locale, t } = useLanguage();
  const showSources = useFeature("sources");
  const tr = (key: ViewerText) => viewerText(locale, key);
  const [index, setIndex] = useState(initialIndex);
  const [viewport, setViewport] = useState({ width: 800, height: 560 });
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [expanded, setExpanded] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(true);
  const [overlay, setOverlay] = useState(true);
  const [showBoxes, setShowBoxes] = useState(true);
  const [fillOpacity, setFillOpacity] = useState(0.2);
  const [showLabels, setShowLabels] = useState(true);
  const [showConfidence, setShowConfidence] = useState(true);
  const [classFilter, setClassFilter] = useState("");
  const [minimumConfidence, setMinimumConfidence] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"index" | "class" | "confidence">("index");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(preferredBoxIds?.[initialIndex] ?? null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number; moved: boolean } | null>(null);
  const image = images[index];
  const fit = image ? fitScale(image.width, image.height, Math.max(1, viewport.width), Math.max(1, viewport.height)) : 1;
  const scale = fit * view.zoom;
  const left = image ? (viewport.width - image.width * scale) / 2 + view.x : 0;
  const top = image ? (viewport.height - image.height * scale) / 2 + view.y : 0;
  const classes = image ? [...new Set(image.boxes.map((box) => box.className))].sort() : [];
  const filtered = image ? filterVisionBoxes(image.boxes, { className: classFilter, minimumConfidence, search }).sort((a, b) => sort === "class" ? a.className.localeCompare(b.className) : sort === "confidence" ? (b.confidence ?? -1) - (a.confidence ?? -1) : Number(a.id.split(":").at(-1)) - Number(b.id.split(":").at(-1))) : [];
  const visible = filtered.filter((box) => !hidden.has(box.id));
  const selected = visible.find((box) => box.id === selectedId) ?? null;

  useEffect(() => { const element = canvas.current; if (!element) return; const observer = new ResizeObserver((entries) => { const rect = entries[0]?.contentRect; if (rect && rect.width && rect.height) setViewport({ width: rect.width, height: rect.height }); }); observer.observe(element); return () => observer.disconnect(); }, [expanded, inspectorOpen]);
  useEffect(() => {
    const element = canvas.current;
    if (!element || !image) return;
    return bindCanvasWheel(element, (event) => {
      const rect = element.getBoundingClientRect();
      setView((current) => zoomAtPointer(current, clamp(current.zoom * wheelZoomFactor(event.deltaY, event.deltaMode), 0.25, Math.max(12, 1 / fit)), fit, image.width, image.height, viewport.width, viewport.height, event.clientX - rect.left, event.clientY - rect.top));
    });
  }, [expanded, image, fit, viewport.width, viewport.height]);
  useEffect(() => {
    const strip = gallery.current;
    const current = strip?.querySelector('[aria-current="true"]');
    if (!strip || !current) return;
    const bounds = strip.getBoundingClientRect(), item = current.getBoundingClientRect();
    // Scroll only the thumbnail strip. A document scroll would displace the canvas.
    if (item.left < bounds.left) strip.scrollLeft += item.left - bounds.left;
    else if (item.right > bounds.right) strip.scrollLeft += item.right - bounds.right;
  }, [index, galleryOpen, expanded, inspectorOpen]);

  useEffect(() => {
    const root = frame.current;
    if (!expanded || !root) return;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    const dismiss = () => setExpanded(false);
    function handle(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); dismiss(); return; }
      if (event.key !== "Tab" || !root) return;
      const controls = Array.from(root.querySelectorAll<HTMLElement>(
        'button:enabled, a[href], summary, input:enabled, select:enabled, textarea:enabled, [tabindex="0"]'
      )).filter(item => item.getClientRects().length);
      const first = controls.at(0), last = controls.at(-1);
      if (!first || !last) return;
      const atBoundary = document.activeElement === (event.shiftKey ? first : last);
      if (atBoundary || event.shiftKey && document.activeElement === root) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    window.addEventListener("keydown", handle);
    window.addEventListener("popstate", dismiss);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", handle);
      window.removeEventListener("popstate", dismiss);
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll:true });
    };
  }, [expanded]);

  function navigate(next: number) { if (next < 0 || next >= images.length) return; setIndex(next); setView({ zoom: 1, x: 0, y: 0 }); setHidden(new Set()); setSelectedId(preferredBoxIds?.[next] ?? null); setHoveredId(null); onSelectionChange?.(); setClassFilter(""); setSearch(""); }
  function select(id: string | null) { if (id !== selectedId) onSelectionChange?.(); setSelectedId(id); }
  function zoom(next: number, x = viewport.width / 2, y = viewport.height / 2) { if (!image) return; setView((current) => zoomAtPointer(current, clamp(next, 0.25, Math.max(12, 1 / fit)), fit, image.width, image.height, viewport.width, viewport.height, x, y)); }
  function selectAt(clientX: number, clientY: number) {
    if (!image || !overlay || !showBoxes || drag.current?.moved) return;
    const rect = canvas.current?.getBoundingClientRect(); if (!rect) return;
    const { x, y } = imagePointFromViewport(clientX - rect.left, clientY - rect.top, left, top, scale);
    select(nextOverlappingBox(boxesAtPoint(visible, x, y), selectedId)?.id ?? null);
  }
  function keyDown(event: React.KeyboardEvent) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.closest("input,textarea,select,[role=alertdialog]"))) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); navigate(index + (locale === "ar" ? 1 : -1)); }
    else if (event.key === "ArrowRight") { event.preventDefault(); navigate(index + (locale === "ar" ? -1 : 1)); }
    else if (event.key === "+" || event.key === "=") { event.preventDefault(); zoom(view.zoom * 1.25); }
    else if (event.key === "-") { event.preventDefault(); zoom(view.zoom / 1.25); }
    else if (event.key === "0") { event.preventDefault(); setView({ zoom: 1, x: 0, y: 0 }); }
  }
  const workspace = <div className="flex min-h-full min-w-0 flex-col rounded-xl border bg-card shadow-sm lg:h-full lg:min-h-0" tabIndex={0} onKeyDown={keyDown} aria-label={tr("Interactive image viewer")}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2"><div className="grid w-full min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 sm:w-[21rem]"><Button variant="icon" aria-label={tr("Previous image")} disabled={index === 0} onClick={() => navigate(index - 1)}><ChevronLeft size={17} className="rtl:rotate-180"/></Button><span aria-live="polite" className="shrink-0 text-sm font-semibold tabular-nums">{images.length ? `${formatCount(index + 1, locale)} ${tr("of")} ${formatCount(images.length, locale)}` : tr("No images")}</span><Tooltip label={`${tr("Image filename")}: ${image?.name ?? tr("Unavailable")}`} content={image?.name ?? tr("Unavailable")} className="min-w-0 justify-start text-sm text-muted"><span className="block truncate" dir="auto">{image?.name ?? tr("No image")}</span></Tooltip><Button variant="icon" aria-label={tr("Next image")} disabled={index >= images.length - 1} onClick={() => navigate(index + 1)}><ChevronRight size={17} className="rtl:rotate-180"/></Button></div><div className="flex flex-wrap items-center gap-2"><Button variant="icon" aria-label={tr("Zoom out")} onClick={() => zoom(view.zoom / 1.25)}><Minus size={16}/></Button><span className="w-14 text-center text-xs tabular-nums">{Math.round(scale * 100)}%</span><Button variant="icon" aria-label={tr("Zoom in")} onClick={() => zoom(view.zoom * 1.25)}><Plus size={16}/></Button><Button variant="outline" onClick={() => setView({ zoom: 1, x: 0, y: 0 })}><Maximize2 size={15}/>{tr("Fit")}</Button><Button variant="outline" onClick={() => setView({ zoom: 1 / fit, x: 0, y: 0 })}>{tr("Actual size")}</Button><Button variant="icon" aria-label={tr("Reset view")} onClick={() => setView({ zoom: 1, x: 0, y: 0 })}><RotateCcw size={16}/></Button>{mode !== "library" && <Button variant="icon" aria-pressed={inspectorOpen} aria-label={tr(inspectorOpen ? "Hide inspector" : "Show inspector")} onClick={() => setInspectorOpen(!inspectorOpen)}>{inspectorOpen ? <PanelRightClose size={17}/> : <PanelRightOpen size={17}/>}</Button>}<Button variant="icon" aria-haspopup="dialog" aria-expanded={expanded} aria-label={tr(expanded ? "Close expanded viewer" : "Expand viewer")} onClick={() => setExpanded(!expanded)}>{expanded ? <X size={17}/> : <Expand size={17}/>}</Button></div></div>
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row"><div className="flex min-w-0 flex-1 flex-col"><div className="relative flex flex-wrap items-center gap-3 border-b px-3 py-2 text-sm"><span className="rounded-full border px-2 py-1 text-xs font-semibold">{tr(mode === "ground-truth" ? "Ground Truth · human labels" : mode === "prediction" ? "Model predictions" : "Image library")}</span>{mode !== "library" && <details onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}><summary className="cursor-pointer rounded-md border px-3 py-1 text-xs font-medium">{tr("Display options")}</summary><div className="absolute start-2 z-20 mt-2 flex max-h-[55dvh] w-52 max-w-[95%] overflow-y-auto flex-col gap-3 rounded-lg border bg-card p-3 shadow-xl"><Button variant={overlay ? "secondary" : "ghost"} onClick={() => setOverlay(!overlay)}>{overlay ? <Eye size={14}/> : <EyeOff size={14}/>} {tr(overlay ? "Overlay" : "Original")}</Button><label className="flex items-center gap-1"><input type="checkbox" checked={showBoxes} onChange={(event) => setShowBoxes(event.target.checked)}/>{tr("Boxes")}</label><label className="block text-xs">{tr("Fill opacity")}: {Math.round(fillOpacity * 100)}%<input aria-label={tr("Box fill opacity")} type="range" min="0" max="80" step="5" value={Math.round(fillOpacity * 100)} onChange={(event) => setFillOpacity(boxFillOpacity(Number(event.target.value)))} className="mt-1 w-full"/><span className="text-muted">{tr("Applies for this viewer session.")}</span></label><label className="flex items-center gap-1"><input type="checkbox" checked={showLabels} onChange={(event) => setShowLabels(event.target.checked)}/>{tr("Labels")}</label>{mode === "prediction" && <label className="flex items-center gap-1"><input type="checkbox" checked={showConfidence} onChange={(event) => setShowConfidence(event.target.checked)}/>{tr("Confidence")}</label>}</div></details>}<span className="ms-auto text-xs text-muted">{image ? `${image.width} × ${image.height}${image.split ? ` · ${image.split === "train" ? t("datasetSplitTrain") : image.split === "val" || image.split === "valid" ? t("datasetSplitValidation") : image.split === "test" ? t("datasetSplitTest") : image.split}` : ""}` : ""}</span></div>
      <div ref={canvas} dir="ltr" className="relative min-h-[clamp(260px,48dvh,480px)] flex-1 touch-none overflow-hidden lg:min-h-[320px] bg-slate-950" style={{ height: expanded ? "calc(100vh - 230px)" : 560, cursor: view.zoom > 1 ? "grab" : "default" }} onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (!drag.current || !(event.buttons & 1)) return; const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y; if (isDrag(drag.current.startX, drag.current.startY, event.clientX, event.clientY)) drag.current.moved = true; if (drag.current.moved) setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy })); drag.current.x = event.clientX; drag.current.y = event.clientY; }} onPointerUp={(event) => { selectAt(event.clientX, event.clientY); drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {image ? <div className="absolute top-0 left-0 origin-top-left" style={{ width: image.width, height: image.height, transform: `translate(${left}px, ${top}px) scale(${scale})` }}>{image.src ? <Image unoptimized src={image.src} alt={image.name} width={image.width} height={image.height} draggable={false} className="h-full w-full select-none"/> : <div className="grid h-full w-full place-items-center bg-slate-900 text-slate-300">{tr("Original image unavailable")}</div>}{image.src && overlay && showBoxes && <svg viewBox={`0 0 ${image.width} ${image.height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-label={`${formatCount(visible.length, locale)} ${tr(mode === "ground-truth" ? "visible annotations" : "visible detections")}`}>{visible.map((box) => { const label = `${box.className}${showConfidence && box.confidence != null ? ` ${(box.confidence * 100).toFixed(0)}%` : ""}`; const position = labelPlacement(box, label, scale, image.width, image.height); return <g key={box.id}><rect x={box.xyxy[0]} y={box.xyxy[1]} width={Math.max(1, box.xyxy[2] - box.xyxy[0])} height={Math.max(1, box.xyxy[3] - box.xyxy[1])} fill={box.color} fillOpacity={fillOpacity} stroke={box.color} strokeWidth={selectedId === box.id || hoveredId === box.id ? 4 : 2} vectorEffect="non-scaling-stroke"/>{showLabels && <g transform={`translate(${position.x},${position.y})`}><rect width={position.width} height={position.height} fill="#0f172a" fillOpacity="0.93"/><text x={4 / scale} y={Math.min(14 / scale, position.height * 0.8)} fontSize={Math.min(12 / scale, position.height * 0.7)} fill="white" textLength={Math.max(0.1, Math.min((label.length * 7) / scale, position.width - 5 / scale))} lengthAdjust="spacingAndGlyphs">{label}</text></g>}</g>; })}</svg>}</div> : <p className="grid h-full place-items-center text-sm text-slate-300">{tr("No images available.")}</p>}
      </div>
      {galleryOpen && images.length > 1 && <div ref={gallery} aria-label={tr("Image thumbnails")} className="flex gap-2 overflow-x-auto overscroll-x-contain border-t p-2">{images.map((item, position) => <button key={item.id} type="button" aria-label={`${tr("Open")} ${item.name}`} aria-current={position === index ? "true" : undefined} onClick={() => navigate(position)} className={`w-20 shrink-0 rounded-lg border p-1 text-left focus-visible:ring-2 focus-visible:ring-blue-500 ${position === index ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : ""}`}>{item.src ? <Image unoptimized src={item.src} alt="" width={88} height={56} className="h-12 w-full rounded object-cover"/> : <span className="grid h-14 place-items-center text-[10px] text-muted">{tr("Unavailable")}</span>}<span className="block text-center text-xs text-muted">{formatCount(position + 1, locale)}{mode !== "library" && <> · {formatCount(item.boxes.length, locale)} {tr("objects")}</>}</span></button>)}</div>}{images.length > 1 && <Button variant="ghost" className="self-start text-xs" onClick={() => setGalleryOpen(!galleryOpen)}>{tr(galleryOpen ? "Hide thumbnails" : "Show thumbnails")}</Button>}</div>
      {mode !== "library" && inspectorOpen && <aside className="w-full min-w-0 border-t break-words [overflow-wrap:anywhere] lg:w-[min(36%,340px)] xl:w-[350px] lg:shrink-0 lg:overflow-y-auto lg:overscroll-contain lg:border-s lg:border-t-0"><div className="space-y-2 border-b p-3"><h2 className="font-semibold">{tr(mode === "ground-truth" ? "Annotations" : "Detections")}</h2><p className="text-xs text-muted">{formatCount(visible.length, locale)} {tr("visible of")} {formatCount(image?.boxes.length ?? 0, locale)} {tr("total")}</p><details open={!preferredBoxIds?.[index] || undefined} className="space-y-2"><summary className="cursor-pointer text-sm">{tr("Filter by class")} · {tr("Sort objects")}</summary><div className="grid grid-cols-2 gap-2"><select aria-label={tr("Filter by class")} value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="rounded-md border bg-background p-2 text-xs"><option value="">{tr("All classes")}</option>{classes.map((name) => <option key={name}>{name}</option>)}</select><select aria-label={tr("Sort objects")} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="rounded-md border bg-background p-2 text-xs"><option value="index">{tr("Object order")}</option><option value="class">{tr("Class name")}</option>{mode === "prediction" && <option value="confidence">{tr("Confidence")}</option>}</select></div><input aria-label={tr("Search objects")} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tr("Search class or index")} className="w-full rounded-md border bg-background p-2 text-xs"/>{mode === "prediction" && <label className="block text-xs">{tr("Minimum confidence")}: {Math.round(minimumConfidence * 100)}%<input type="range" min="0" max="100" value={Math.round(minimumConfidence * 100)} onChange={(event) => setMinimumConfidence(Number(event.target.value) / 100)} className="mt-1 w-full"/></label>}<div className="flex gap-2"><Button variant="outline" onClick={() => setHidden(new Set())}>{tr("Show all")}</Button><Button variant="outline" onClick={() => setHidden(new Set(image?.boxes.map((box) => box.id) ?? []))}>{tr("Hide all")}</Button></div></details></div>
        {selected && image && <div className="space-y-3 border-t p-4 text-sm"><h3 className="flex flex-wrap items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full border border-foreground/30" style={{ backgroundColor: selected.color }}/>{tr("Selected object")} · <bdi>{selected.className}</bdi></h3>{image.src && <svg role="img" aria-label={tr("Selected object") + " · " + selected.className} viewBox={`${selected.xyxy[0]} ${selected.xyxy[1]} ${Math.max(1, selected.xyxy[2] - selected.xyxy[0])} ${Math.max(1, selected.xyxy[3] - selected.xyxy[1])}`} className="h-32 w-full rounded border bg-slate-950" preserveAspectRatio="xMidYMid meet"><image href={image.src} width={image.width} height={image.height}/></svg>}{selected.confidence != null && <p className="flex flex-wrap justify-between gap-1">{tr("Detection confidence")} <bdi className="font-semibold tabular-nums">{(selected.confidence * 100).toFixed(1)}%</bdi></p>}<details className="space-y-1 text-xs text-muted"><summary className="cursor-pointer">{tr("Technical details")}</summary><bdi className="block break-all">{image.name}</bdi><p className="text-muted">{tr("Location")}: {selected.xyxy[0].toFixed(0)}, {selected.xyxy[1].toFixed(0)} · {tr("Size")}: {(selected.xyxy[2] - selected.xyxy[0]).toFixed(0)} × {(selected.xyxy[3] - selected.xyxy[1]).toFixed(0)} px</p>{showSources && image.source && <p className="text-muted">{tr("Source")}: {image.source}</p>}{image.durationMs != null && <p className="text-muted">{tr("Processing")}: {image.durationMs.toFixed(1)} ms</p>}</details>{renderSelection?.(selected, image)}</div>}
        <div className="max-h-96 space-y-1 overflow-auto p-2 lg:max-h-none lg:overflow-visible">{filtered.length ? filtered.map((box) => <div key={box.id} className={`flex items-center gap-1 rounded-lg border p-1 ${selectedId === box.id ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : ""} ${hidden.has(box.id) ? "opacity-55" : ""}`}><button onMouseEnter={() => setHoveredId(box.id)} onMouseLeave={() => setHoveredId(null)} type="button" onClick={() => { setHidden((current) => { const next = new Set(current); next.delete(box.id); return next; }); select(box.id); }} aria-pressed={selectedId === box.id} className="flex min-w-0 flex-1 items-center gap-2 rounded p-1 text-start text-sm focus-visible:ring-2 focus-visible:ring-blue-500"><span className="h-3 w-3 shrink-0 rounded-full border border-foreground/30" style={{ backgroundColor: box.color }}/><span className="min-w-0 flex-1"><span className="block truncate">#{box.id.split(":").at(-1)} {box.className} {box.confidence == null ? "" : `· ${(box.confidence * 100).toFixed(1)}%`}</span>{mode === "ground-truth" && <span className="block tabular-nums text-muted">x {box.xyxy[0].toFixed(0)}, y {box.xyxy[1].toFixed(0)} · {(box.xyxy[2] - box.xyxy[0]).toFixed(0)} × {(box.xyxy[3] - box.xyxy[1]).toFixed(0)} px</span>}</span></button><Button variant="icon" aria-label={`${tr(hidden.has(box.id) ? "Show" : "Hide")} ${box.className} ${tr("object")}`} onClick={() => setHidden((current) => { const next = new Set(current); if (next.has(box.id)) next.delete(box.id); else next.add(box.id); return next; })}>{hidden.has(box.id) ? <Eye size={14}/> : <EyeOff size={14}/>}</Button></div>) : <p className="p-4 text-center text-xs text-muted">{tr(image?.boxes.length ? "No objects match these filters." : mode === "prediction" ? "No detections in this image." : "No annotations in this image.")}</p>}</div>
      </aside>}</div><details className="border-t px-3 py-2 text-xs text-muted"><summary className="cursor-pointer">{tr("Image metadata")}</summary><p className="mt-1 break-all">{image?.name ?? tr("Unavailable")} · {image?.width ?? "?"} × {image?.height ?? "?"}</p>{image?.src && <a className="mt-1 me-3 inline-block text-blue-600 underline" href={image.src} download={image.name}>{tr("Download original image")}</a>}{image?.annotatedSrc && <a className="mt-1 inline-block text-blue-600 underline" href={image.annotatedSrc} download={`annotated-${image.name}.png`}>{tr("Download saved annotation")}</a>}</details></div>;
  return <div ref={frame} role={expanded ? "dialog" : undefined} aria-modal={expanded || undefined}
    tabIndex={expanded ? -1 : undefined} aria-label={expanded ? tr("Expanded image viewer") : undefined}
    className={expanded ? "fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-2 md:p-4" : "min-w-0 lg:h-[clamp(700px,85dvh,950px)]"}>
    {workspace}
  </div>;
}
