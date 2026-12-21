"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Expand, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { InfoTooltip } from "@/components/ui/info-tooltip";

type Box = { classId: number; x: number; y: number; width: number; height: number };
type Preview = { image: string; boxes: Box[] };
type Version = { id: string; version: number; status: string; classMappingJson: string; statisticsJson: string; validationJson: string; dataset: { name: string } };
type Mapping = { index: number; name: string };
const basename = (value: string) => value.split(/[\\/]/).at(-1) ?? value;

function PreviewImage({ versionId, preview, mapping, colors, expanded = false }: { versionId: string; preview: Preview; mapping: Mapping[]; colors: Record<string, string>; expanded?: boolean }) {
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const source = `/api/dataset-files/${versionId}?path=${encodeURIComponent(preview.image)}`;
  return <div className="relative mx-auto max-w-full overflow-hidden rounded-lg border bg-slate-100 dark:bg-slate-950" style={{ width: expanded ? "min(90vw, 1300px)" : "min(100%, 900px)", aspectRatio: dimensions ? `${dimensions.width}/${dimensions.height}` : "16/9" }}>
    <Image key={source} src={source} alt={basename(preview.image)} fill unoptimized className="object-contain" onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}/>
    {dimensions && preview.boxes.map((box, index) => {
      const name = mapping.find((item) => item.index === box.classId)?.name ?? `Class ${box.classId}`;
      return <span key={index} aria-label={`${name} annotation`} className="pointer-events-none absolute border-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.65)]" style={{ left: `${(box.x - box.width / 2) * 100}%`, top: `${(box.y - box.height / 2) * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%`, borderColor: colors[name] ?? "#2563eb" }}/>;
    })}
  </div>;
}

export function DatasetDetails({ version, classColors }: { version: Version; classColors: Record<string, string> }) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const mapping = JSON.parse(version.classMappingJson) as Mapping[];
  const stats = JSON.parse(version.statisticsJson) as { splitCounts: Record<string, number>; objectCount: number; previews: Preview[] };
  const issues = JSON.parse(version.validationJson) as Array<{ level: string; code: string; path?: string; message: string }>;
  const preview = stats.previews[selected];
  useEffect(() => { if (!expanded) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [expanded]);
  return <div className="space-y-6"><div className="flex items-center justify-between gap-3"><PageHeader section="Training Studio" title={version.dataset.name} description={`Dataset version ${version.version} · imported labels and validation summary`}/><StatusBadge status={version.status}/></div>
    <div className="grid gap-4 md:grid-cols-3"><section className="rounded-xl border bg-card p-4"><h2 className="font-medium">Class mapping <InfoTooltip term="class"/></h2><ul className="mt-3 space-y-2 text-sm">{mapping.map((item) => <li key={item.index} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-foreground/30" style={{ backgroundColor: classColors[item.name] ?? "#2563eb" }}/><span>{item.name}</span><span className="ml-auto text-xs text-muted">#{item.index}</span></li>)}</ul></section><section className="rounded-xl border bg-card p-4"><h2 className="font-medium">Dataset statistics <InfoTooltip term="dataset"/></h2><p className="mt-3 text-sm">Images: {Object.values(stats.splitCounts).reduce((sum, value) => sum + value, 0)}</p><p className="text-sm">Annotations <InfoTooltip term="annotation"/>: {stats.objectCount}</p><div className="mt-2 space-y-1 text-xs text-muted">{Object.entries(stats.splitCounts).map(([name, count]) => <p key={name}>{name}: {count}</p>)}</div></section><section className="rounded-xl border bg-card p-4"><h2 className="font-medium">Validation <InfoTooltip term="validation"/></h2><p className="mt-3 text-sm">{issues.filter((issue) => issue.level === "error").length} errors · {issues.filter((issue) => issue.level === "warning").length} warnings</p></section></div>
    <section className="rounded-xl border bg-card p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Annotated image preview</h2>{preview && <Button variant="outline" onClick={() => setExpanded(true)}><Expand size={15}/>Expand image</Button>}</div>{preview ? <div className="mt-4 grid gap-5 lg:grid-cols-[200px_1fr]"><div className="max-h-80 space-y-2 overflow-y-auto">{stats.previews.map((item, index) => <button key={item.image} type="button" className={`block w-full truncate rounded border p-2 text-left text-xs focus-visible:ring-2 focus-visible:ring-blue-500 ${index === selected ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : ""}`} onClick={() => setSelected(index)}>{basename(item.image)}</button>)}</div><div><PreviewImage key={preview.image} versionId={version.id} preview={preview} mapping={mapping} colors={classColors}/><p className="mt-2 text-xs text-muted">{preview.boxes.length} labeled object(s)</p></div></div> : <p className="mt-3 text-sm text-muted">No readable image preview was imported.</p>}</section>
    <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">Validation details</h2>{issues.length ? <ul className="mt-3 space-y-2 text-sm">{issues.map((issue, index) => <li key={index} className={issue.level === "error" ? "text-red-600" : "text-amber-600"}>{issue.message}<details className="text-xs text-muted"><summary className="cursor-pointer">Technical details</summary>{issue.code} {issue.path ?? ""}</details></li>)}</ul> : <p className="mt-3 text-sm text-emerald-600">No validation issues.</p>}</section>
    {expanded && preview && <div role="dialog" aria-modal="true" aria-label={`${basename(preview.image)} enlarged preview`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setExpanded(false)}><div className="max-h-[95vh] w-full max-w-[1400px] overflow-auto rounded-xl bg-card p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-3 flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{basename(preview.image)}</p><Button variant="icon" aria-label="Close image preview" onClick={() => setExpanded(false)}><X size={18}/></Button></div><PreviewImage key={preview.image} versionId={version.id} preview={preview} mapping={mapping} colors={classColors} expanded/></div></div>}
  </div>;
}
