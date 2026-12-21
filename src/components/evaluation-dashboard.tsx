"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpDown, CalendarDays, ChevronDown, Clock3, Database, Expand, GitCompareArrows, Layers3, Search, TrendingUp, X } from "lucide-react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ClassScore, EvaluationModel, HistoryPoint, MetricKey, Plot, Scores } from "@/lib/evaluation-data";
import { formatDuration, formatPercent, formatUtcDate, metricDelta } from "@/lib/model-presentation";
import { RenameModel } from "@/components/rename-model";

type Tab = "overview" | "classes" | "history" | "compare";
type Split = "validation" | "test";
const tabs: Array<{ key: Tab; label: string; icon: typeof Activity }> = [
  { key: "overview", label: "Overview", icon: Activity },
  { key: "classes", label: "Class Performance", icon: Layers3 },
  { key: "history", label: "Training History", icon: TrendingUp },
  { key: "compare", label: "Compare Models", icon: GitCompareArrows },
];
const metricMeta: Array<{ key: MetricKey; label: string; help: string; color: string }> = [
  { key: "precision", label: "Precision", help: "Of predicted objects, the share that were correct.", color: "#2563eb" },
  { key: "recall", label: "Recall", help: "Of labeled objects, the share that the model found.", color: "#0d9488" },
  { key: "mAP50", label: "mAP50", help: "Mean average precision at 50% intersection over union.", color: "#7c3aed" },
  { key: "mAP50_95", label: "mAP50–95", help: "Mean average precision averaged across stricter overlap thresholds from 50% to 95%.", color: "#d97706" },
];
const configurationLabels: Record<string, string> = { architecture: "Architecture", epochs: "Configured epochs", imgsz: "Image size", batch: "Batch size", workers: "Workers", device: "Device", amp: "Mixed precision", patience: "Patience", seed: "Seed" };
const chartTooltip = { backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--foreground)" };

function MetricCards({ title, subtitle, scores }: { title: string; subtitle: string; scores: Scores | null }) {
  return <section className="space-y-3">
    <div><h3 className="text-base font-semibold text-foreground">{title}</h3><p className="text-xs text-muted">{subtitle}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metricMeta.map((metric) => {
      const value = scores?.[metric.key] ?? null;
      return <div key={metric.key} className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted"><span>{metric.label}</span><InfoTooltip term={metric.key === "mAP50_95" ? "map5095" : metric.key === "mAP50" ? "map50" : metric.key}/></div>
        <p className="mt-3 text-2xl font-semibold tracking-tight" style={{ color: value === null ? "var(--muted)" : metric.color }}>{formatPercent(value)}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true"><div className="h-full rounded-full" style={{ width: `${(value ?? 0) * 100}%`, backgroundColor: metric.color }}/></div>
      </div>;
    })}</div>
  </section>;
}

function PlotCard({ plot, onExpand }: { plot: Plot; onExpand: (plot: Plot) => void }) {
  return <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
    <div className="flex items-center justify-between gap-3 border-b px-4 py-3"><h3 className="text-sm font-semibold">{plot.title}</h3><button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400" onClick={() => onExpand(plot)}><Expand size={14}/>Expand</button></div>
    <button type="button" className="block w-full bg-white p-2 dark:bg-slate-100" onClick={() => onExpand(plot)} aria-label={`Expand ${plot.title}`}><Image unoptimized src={plot.url} width={1100} height={780} alt={plot.title} className="h-auto w-full object-contain"/></button>
  </section>;
}

function HistoryChart({ title, subtitle, history, series, percentage = false }: { title: string; subtitle: string; history: HistoryPoint[]; series: Array<{ key: keyof HistoryPoint; label: string; color: string }>; percentage?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const available = series.some((item) => history.some((row) => row[item.key] !== null));
  useEffect(() => { if (!expanded) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [expanded]);
  return <>{expanded && <div className="fixed inset-0 z-40 bg-slate-950/70" onClick={() => setExpanded(false)}/>}<section role={expanded ? "dialog" : undefined} aria-modal={expanded || undefined} aria-label={expanded ? title : undefined} className={`${expanded ? "fixed inset-4 z-50 overflow-y-auto" : ""} rounded-xl border bg-card p-4 shadow-sm`}>
    <div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">{title}</h3><p className="mb-4 text-xs text-muted">{subtitle}</p></div>{available && <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400" onClick={() => setExpanded(!expanded)}>{expanded ? <X size={14}/> : <Expand size={14}/>} {expanded ? "Close" : "Expand"}</button>}</div>
    {!available ? <p className="grid h-52 place-items-center text-sm text-muted">No recorded epoch values for this chart.</p> : <div className={`${expanded ? "h-[75vh]" : "h-72"} w-full`}><ResponsiveContainer width="100%" height="100%"><LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false}/><XAxis dataKey="epoch" tick={{ fill: "var(--muted)", fontSize: 11 }} tickLine={false}/><YAxis tickFormatter={percentage ? (value: number) => `${Math.round(value * 100)}%` : undefined} tick={{ fill: "var(--muted)", fontSize: 11 }} tickLine={false}/>
      <Tooltip contentStyle={chartTooltip} formatter={(value) => typeof value === "number" ? percentage ? `${(value * 100).toFixed(1)}%` : value.toFixed(3) : "Unavailable"}/><Legend wrapperStyle={{ fontSize: 11 }}/>
      {series.map((item) => <Line key={item.key} type="monotone" dataKey={item.key} name={item.label} stroke={item.color} strokeWidth={2} dot={false} connectNulls={false}/>)}</LineChart></ResponsiveContainer></div>}
  </section></>;
}

function ClassPerformance({ model, onExpand }: { model: EvaluationModel; onExpand: (plot: Plot) => void }) {
  const [split, setSplit] = useState<Split>(model.test ? "test" : "validation");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<MetricKey | "name">("mAP50_95");
  const [descending, setDescending] = useState(true);
  const evaluation = split === "test" ? model.test : model.validation;
  const rows = useMemo(() => [...(evaluation?.perClass ?? [])].filter((row) => row.name.toLowerCase().includes(search.toLowerCase())).sort((a, b) => {
    if (sortKey === "name") return (descending ? -1 : 1) * a.name.localeCompare(b.name);
    const av = a[sortKey], bv = b[sortKey];
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return (descending ? -1 : 1) * (av - bv);
  }), [evaluation, search, sortKey, descending]);
  function changeSort(key: MetricKey | "name") { if (sortKey === key) setDescending(!descending); else { setSortKey(key); setDescending(key !== "name"); } }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Class performance</h2><p className="text-sm text-muted">Inspect measured per-class detection quality.</p></div><div className="inline-flex rounded-lg border bg-card p-1 text-sm"><button onClick={() => setSplit("validation")} className={`rounded-md px-3 py-1.5 ${split === "validation" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted"}`}>Validation</button><button onClick={() => setSplit("test")} className={`rounded-md px-3 py-1.5 ${split === "test" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted"}`}>Held-out test</button></div></div>
    {!evaluation ? <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted">No saved {split === "test" ? "held-out test" : "validation"} metrics for this model.</div> : <>
      <div className="rounded-xl border bg-card p-4 shadow-sm"><h3 className="text-sm font-semibold">mAP by class</h3><p className="mb-4 text-xs text-muted">Each class keeps its project color. The lighter bar shows the stricter mAP50–95 measure.</p>{rows.length ? <div className="max-h-[560px] overflow-y-auto"><div style={{ height: Math.max(280, rows.length * 38) }}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 4" horizontal={false}/><XAxis type="number" domain={[0, 1]} tickFormatter={(value: number) => `${Math.round(value * 100)}%`} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis type="category" dataKey="name" width={105} tick={{ fill: "var(--foreground)", fontSize: 11 }}/><Tooltip contentStyle={chartTooltip} formatter={(value) => typeof value === "number" ? formatPercent(value) : "Unavailable"}/><Legend wrapperStyle={{ fontSize: 11 }}/><Bar dataKey="mAP50" name="mAP50" radius={[0, 4, 4, 0]}>{rows.map((row) => <Cell key={row.index} fill={model.classColors[row.name] ?? "#2563eb"}/>)}</Bar><Bar dataKey="mAP50_95" name="mAP50–95" radius={[0, 4, 4, 0]}>{rows.map((row) => <Cell key={row.index} fill={model.classColors[row.name] ?? "#2563eb"} fillOpacity={0.55}/>)}</Bar></BarChart></ResponsiveContainer></div></div> : <p className="py-10 text-center text-sm text-muted">No classes match this search.</p>}</div>
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="text-sm font-semibold">Detailed class metrics</h3><p className="text-xs text-muted">Sort columns or search class names.</p></div><label className="relative"><Search size={15} className="absolute left-3 top-2.5 text-muted"/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search classes" aria-label="Search classes" className="w-52 rounded-md border bg-background py-2 pl-9 pr-3 text-sm"/></label></div><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-50 text-xs text-muted dark:bg-slate-800/60"><tr>{(["name", ...metricMeta.map((item) => item.key)] as Array<"name" | MetricKey>).map((key) => <th key={key} scope="col" className="px-4 py-3"><button className="inline-flex items-center gap-1 font-semibold" onClick={() => changeSort(key)}>{key === "name" ? "Class" : metricMeta.find((item) => item.key === key)?.label}<ArrowUpDown size={12}/></button></th>)}</tr></thead><tbody>{rows.map((row: ClassScore) => <tr key={`${row.index}-${row.name}`} className="border-t hover:bg-slate-50 dark:hover:bg-slate-800/40"><th scope="row" className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-foreground/30" style={{ backgroundColor: model.classColors[row.name] ?? "#2563eb" }}/>{row.name}</span></th>{metricMeta.map((item) => <td key={item.key} className="px-4 py-3 tabular-nums">{formatPercent(row[item.key])}</td>)}</tr>)}</tbody></table></div></div>
    </>}
    {model.confusionPlot && <PlotCard plot={model.confusionPlot} onExpand={onExpand}/>}
    {model.precisionRecallPlot && <PlotCard plot={model.precisionRecallPlot} onExpand={onExpand}/>}
    {!model.confusionPlot && !model.precisionRecallPlot && <p className="text-sm text-muted">No saved confusion-matrix or precision–recall image is available.</p>}
  </div>;
}

function CompareModels({ models, selectedId }: { models: EvaluationModel[]; selectedId: string }) {
  const [ids, setIds] = useState<string[]>(() => [selectedId, ...models.filter((item) => item.id !== selectedId).slice(0, 1).map((item) => item.id)]);
  const selected = models.filter((item) => ids.includes(item.id));
  const baseline = selected[0];
  const differentDataset = selected.length > 1 && selected.some((item) => !baseline.datasetVersionId || item.datasetVersionId !== baseline.datasetVersionId);
  function toggle(id: string) { setIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]); }
  return <div className="space-y-5"><div><h2 className="text-lg font-semibold">Compare models</h2><p className="text-sm text-muted">Choose at least two models. Differences are percentage points relative to the first selected model and appear only for the same dataset version and split.</p></div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{models.map((model) => <label key={model.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-sm ${ids.includes(model.id) ? "border-blue-500 ring-1 ring-blue-500/30" : ""}`}><input type="checkbox" checked={ids.includes(model.id)} onChange={() => toggle(model.id)} className="mt-1"/><span className="min-w-0"><span className="block truncate font-medium">{model.name}</span><span className="block text-xs text-muted">{model.projectName} · {formatUtcDate(model.trainingStartedAt)}</span></span></label>)}</div>
    {selected.length < 2 ? <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted">Select two or more models to compare measured results.</div> : <>
      {differentDataset && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">Some selected models use different dataset versions. Their scores remain visible, but metric differences are withheld because the evaluations are not directly comparable.</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{selected.map((model, index) => {
        const sameDataset = !!baseline.datasetVersionId && baseline.datasetVersionId === model.datasetVersionId;
        return <article key={model.id} className={`rounded-xl border bg-card p-4 shadow-sm ${model.id === selectedId ? "border-blue-500" : ""}`}><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-medium uppercase tracking-wide text-muted">{index === 0 ? "Baseline" : `Model ${index + 1}`}</p><h3 className="mt-1 font-semibold">{model.name}</h3></div><span className="rounded-full border px-2 py-0.5 text-[11px] text-muted">{model.status}</span></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-y py-3 text-xs"><div><dt className="text-muted">Training date</dt><dd className="mt-1 font-medium">{formatUtcDate(model.trainingStartedAt)}</dd></div><div><dt className="text-muted">Epochs completed</dt><dd className="mt-1 font-medium">{model.epochsCompleted ?? "Unavailable"}</dd></div><div><dt className="text-muted">Duration</dt><dd className="mt-1 font-medium">{formatDuration(model.durationSeconds)}</dd></div><div><dt className="text-muted">Architecture</dt><dd className="mt-1 font-medium">{model.architecture ?? "Unavailable"}</dd></div><div className="col-span-2"><dt className="text-muted">Dataset</dt><dd className="mt-1 font-medium">{model.datasetName}{!sameDataset && index > 0 ? " · different version" : ""}</dd></div></dl>
          {(["validation", "test"] as const).map((split) => <div key={split} className="mt-4"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{split === "test" ? "Held-out test" : "Validation"}</h4>{metricMeta.map((metric) => {
            const value = model[split]?.scores[metric.key] ?? null;
            const base = baseline[split]?.scores[metric.key] ?? null;
            const delta = index === 0 ? null : metricDelta(base, value, sameDataset);
            return <div key={metric.key} className="flex items-center justify-between border-t py-1.5 text-sm"><span className="text-muted">{metric.label}</span><span className="text-right font-medium tabular-nums">{formatPercent(value)}{delta !== null && <small className={`ml-2 text-xs ${delta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{delta >= 0 ? "+" : ""}{delta.toFixed(1)} pp</small>}</span></div>;
          })}{!model[split] && <p className="mt-1 text-xs text-muted">No saved evaluation for this split.</p>}</div>)}
        </article>;
      })}</div>
    </>}
  </div>;
}

export function EvaluationDashboard({ models, initialModelId }: { models: EvaluationModel[]; initialModelId?: string }) {
  const router = useRouter();
  const [allModels, setAllModels] = useState(models);
  const [selectedId, setSelectedId] = useState(initialModelId && models.some((item) => item.id === initialModelId) ? initialModelId : models[0]?.id ?? "");
  const [tab, setTab] = useState<Tab>("overview");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [expandedPlot, setExpandedPlot] = useState<Plot | null>(null);
  const model = allModels.find((item) => item.id === selectedId) ?? allModels[0];
  const filteredModels = allModels.filter((item) => `${item.name} ${item.projectName} ${item.architecture ?? ""}`.toLowerCase().includes(modelSearch.toLowerCase()));
  const history = model?.validation?.history.length ? model.validation.history : model?.test?.history ?? [];
  useEffect(() => { if (!expandedPlot) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setExpandedPlot(null); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [expandedPlot]);
  function choose(id: string) { setSelectedId(id); setSelectorOpen(false); setModelSearch(""); router.replace(`/evaluation?modelId=${encodeURIComponent(id)}`, { scroll: false }); }

  if (!model) return <div className="rounded-xl border border-dashed bg-card p-10 text-center"><Activity className="mx-auto mb-3 text-muted" size={28}/><h1 className="text-lg font-semibold">No evaluated models yet</h1><p className="mt-2 text-sm text-muted">Train or register a validated model to see measured evaluation results.</p><Link href="/models" className="mt-4 inline-block text-sm font-medium text-blue-600 underline dark:text-blue-400">Open Model Registry</Link></div>;

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">Model intelligence</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Evaluation</h1><p className="mt-1 text-sm text-muted">Measured performance from saved validation and held-out test artifacts.</p></div><div className="relative w-full sm:w-80"><p className="mb-1.5 text-xs font-medium text-muted">Selected model</p><button type="button" aria-expanded={selectorOpen} aria-haspopup="listbox" onClick={() => setSelectorOpen(!selectorOpen)} className="flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left shadow-sm hover:border-blue-500"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{model.name}</span><span className="block truncate text-xs text-muted">{model.projectName} · {model.architecture ?? "Architecture unavailable"}</span></span><ChevronDown size={17} className="shrink-0 text-muted"/></button>{selectorOpen && <div className="absolute right-0 z-30 mt-2 w-full overflow-hidden rounded-xl border bg-card shadow-xl"><label className="relative block border-b"><Search size={15} className="absolute left-3 top-3.5 text-muted"/><input autoFocus type="search" value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder="Search models or projects" className="w-full bg-transparent py-3 pl-9 pr-3 text-sm outline-none"/></label><div role="listbox" aria-label="Models" className="max-h-72 overflow-y-auto p-1">{filteredModels.map((item) => <button key={item.id} type="button" role="option" aria-selected={item.id === model.id} onClick={() => choose(item.id)} className={`w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 ${item.id === model.id ? "bg-blue-50 dark:bg-blue-950/40" : ""}`}><span className="block truncate text-sm font-medium">{item.name}</span><span className="block truncate text-xs text-muted">{item.projectName} · {formatUtcDate(item.trainingStartedAt)} · {item.architecture ?? "Unknown architecture"} · {item.epochsCompleted ?? item.configuredEpochs ?? "?"} epochs</span></button>)}{!filteredModels.length && <p className="px-3 py-6 text-center text-sm text-muted">No matching models.</p>}</div></div>}</div></header>

    <nav role="tablist" aria-label="Evaluation sections" className="flex gap-1 overflow-x-auto border-b pb-2">{tabs.map(({ key, label, icon: Icon }) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${tab === key ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted hover:bg-slate-100 dark:hover:bg-slate-800"}`}><Icon size={16}/>{label}</button>)}</nav>

    {tab === "overview" && <div role="tabpanel" className="space-y-6"><section className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold tracking-tight">{model.name}</h2><span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold uppercase text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">{model.status}</span></div><p className="mt-1 text-sm text-muted">{model.projectName} · {model.datasetName}</p></div><RenameModel id={model.id} name={model.name} onRenamed={(name) => setAllModels((current) => current.map((item) => item.id === model.id ? { ...item, name, storedName: name } : item))}/></div>
      <div className="mt-5 grid gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4"><div className="flex gap-3"><CalendarDays size={18} className="mt-0.5 text-blue-600"/><div><p className="text-xs text-muted">Training date</p><p className="text-sm font-medium">{formatUtcDate(model.trainingStartedAt, true)}</p></div></div><div className="flex gap-3"><Clock3 size={18} className="mt-0.5 text-teal-600"/><div><p className="text-xs text-muted">Training duration</p><p className="text-sm font-medium">{formatDuration(model.durationSeconds)}</p></div></div><div className="flex gap-3"><Activity size={18} className="mt-0.5 text-violet-600"/><div><p className="text-xs text-muted">Architecture · epochs</p><p className="text-sm font-medium">{model.architecture ?? "Unavailable"} · {model.epochsCompleted ?? model.configuredEpochs ?? "Unavailable"}</p></div></div><div className="flex gap-3"><Database size={18} className="mt-0.5 text-amber-600"/><div><p className="text-xs text-muted">Model created</p><p className="text-sm font-medium">{formatUtcDate(model.modelCreatedAt, true)}</p></div></div></div>
      <details className="mt-4 border-t pt-4 text-xs text-muted"><summary className="cursor-pointer font-medium text-foreground">Technical details</summary><dl className="mt-3 grid gap-2 sm:grid-cols-2"><div><dt>Model ID</dt><dd className="break-all font-mono">{model.id}</dd></div><div><dt>Version</dt><dd className="break-all font-mono">{model.version}</dd></div><div><dt>Artifact key / checkpoint</dt><dd className="break-all font-mono">{model.artifactKey ?? "Unavailable"}</dd></div><div><dt>Run key</dt><dd className="break-all font-mono">{model.runKey ?? "Unavailable"}</dd></div></dl></details>
    </section>
    <MetricCards title="Validation" subtitle="Used during model development and checkpoint selection." scores={model.validation?.scores ?? null}/>
    <MetricCards title="Held-out test" subtitle="Independent images reserved for the final evaluation." scores={model.test?.scores ?? null}/>
    <section className="rounded-xl border bg-card p-4 shadow-sm"><h3 className="text-sm font-semibold">Training configuration</h3><p className="mt-1 text-xs text-muted">Recorded settings for this experiment.</p>{Object.keys(model.configuration).length ? <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(model.configuration).map(([key, value]) => <div key={key} className="rounded-lg border bg-background p-3"><dt className="text-xs text-muted">{configurationLabels[key] ?? key}</dt><dd className="mt-1 text-sm font-semibold">{value}</dd></div>)}</dl> : <p className="mt-4 text-sm text-muted">No training configuration was stored for this model.</p>}</section>
    {(model.validation?.history.length || model.test?.history.length) ? <HistoryChart title="mAP progression" subtitle="Recorded validation mAP across completed epochs." history={history} percentage series={[{ key: "mAP50", label: "mAP50", color: "#2563eb" }, { key: "mAP50_95", label: "mAP50–95", color: "#0d9488" }]}/> : model.trainingPlot ? <PlotCard plot={model.trainingPlot} onExpand={setExpandedPlot}/> : <div className="rounded-xl border border-dashed p-6 text-sm text-muted">No training history or saved curve image is available.</div>}
    </div>}

    {tab === "classes" && <div role="tabpanel"><ClassPerformance key={model.id} model={model} onExpand={setExpandedPlot}/></div>}
    {tab === "history" && <div role="tabpanel" className="space-y-5"><div><h2 className="text-lg font-semibold">Training history</h2><p className="text-sm text-muted">Epoch-level measurements from saved training records. These curves are validation history, not held-out test progression.</p></div>{history.length ? <><div className="grid gap-4 xl:grid-cols-2"><HistoryChart title="Box localization loss" subtitle="Training and validation box loss per epoch." history={history} series={[{ key: "trainBox", label: "Train", color: "#2563eb" }, { key: "valBox", label: "Validation", color: "#0d9488" }]}/><HistoryChart title="Classification loss" subtitle="Training and validation class loss per epoch." history={history} series={[{ key: "trainClass", label: "Train", color: "#7c3aed" }, { key: "valClass", label: "Validation", color: "#d97706" }]}/><HistoryChart title="Distribution focal loss" subtitle="Training and validation DFL per epoch." history={history} series={[{ key: "trainDfl", label: "Train", color: "#2563eb" }, { key: "valDfl", label: "Validation", color: "#0d9488" }]}/><HistoryChart title="mAP progression" subtitle="Validation mAP at each recorded epoch." history={history} percentage series={[{ key: "mAP50", label: "mAP50", color: "#7c3aed" }, { key: "mAP50_95", label: "mAP50–95", color: "#d97706" }]}/><HistoryChart title="Precision and recall progression" subtitle="Validation precision and recall at each recorded epoch." history={history} percentage series={[{ key: "precision", label: "Precision", color: "#2563eb" }, { key: "recall", label: "Recall", color: "#0d9488" }]}/></div>{model.trainingPlot && <PlotCard plot={model.trainingPlot} onExpand={setExpandedPlot}/>}</> : model.trainingPlot ? <PlotCard plot={model.trainingPlot} onExpand={setExpandedPlot}/> : <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted">No epoch history or saved training plot is available for this model.</div>}</div>}
    {tab === "compare" && <div role="tabpanel"><CompareModels key={model.id} models={allModels} selectedId={model.id}/></div>}

    {expandedPlot && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true" aria-label={expandedPlot.title} onClick={() => setExpandedPlot(null)}><div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between border-b px-4 py-3"><h2 className="font-semibold">{expandedPlot.title}</h2><button aria-label="Close expanded chart" onClick={() => setExpandedPlot(null)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20}/></button></div><div className="overflow-auto bg-white p-3 dark:bg-slate-100"><Image unoptimized src={expandedPlot.url} width={1800} height={1300} alt={expandedPlot.title} className="h-auto w-full object-contain"/></div></div></div>}
  </div>;
}
