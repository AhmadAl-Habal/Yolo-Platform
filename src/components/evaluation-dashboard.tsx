"use client";
import { QuickTestLink } from "@/components/quick-test-link";

import { I18nText, useLanguage } from "@/components/language-provider";


import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpDown, CalendarDays, ChevronDown, Clock3, Database, Expand, GitCompareArrows, Layers3, Search, TrendingUp, X } from "lucide-react";
import { HistoryChart, TrainingHistory, ScoreHelp } from "@/components/training-history";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ClassScore, EvaluationModel, MetricKey, Plot, Scores } from "@/lib/evaluation-data";
import { formatDuration, formatPercent, formatUtcDate, metricDelta, modelDisplayName } from "@/lib/model-presentation";
import { trainingConfigValue } from "@/lib/training-config-value";
import { TrainingConfiguration } from "@/components/training-configuration";
import { TrainingArtifact } from "@/components/training-artifact";
import { StatusBadge } from "@/components/ui/status-badge";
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
const chartTooltip = { backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--foreground)" };
function plotTitle(plot: Plot, t: ReturnType<typeof useLanguage>["t"]): string {
  if (!plot.kind) return plot.title;
  const title = t(plot.kind === "training" ? "plotTraining" : plot.kind === "confusion" ? "plotConfusion" : "plotPrecisionRecall");
  return plot.split === "test" ? `${t("uiHeldOutTest")} · ${title}` : plot.split === "val" ? `${t("uiValidation")} · ${title}` : title;
}

function MetricCards({ title, subtitle, scores }: { title: string; subtitle: string; scores: Scores | null }) {
  const { locale } = useLanguage();
  return <section className="space-y-3">
    <div><h3 className="text-base font-semibold text-foreground">{title}</h3><p className="text-xs text-muted">{subtitle}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metricMeta.map((metric) => {
      const value = scores?.[metric.key] ?? null;
      return <div key={metric.key} className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted"><span>{metric.label}</span><ScoreHelp metric={metric.key}/></div>
        <p className="mt-3 text-2xl font-semibold tracking-tight" style={{ color: value === null ? "var(--muted)" : metric.color }}>{formatPercent(value, locale)}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true"><div className="h-full rounded-full" style={{ width: `${(value ?? 0) * 100}%`, backgroundColor: metric.color }}/></div>
      </div>;
    })}</div>
  </section>;
}

function PlotCard({ plot, onExpand }: { plot: Plot; onExpand: (plot: Plot) => void }) {
  const { t } = useLanguage();
  const title = plotTitle(plot, t);
  return <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
    <div className="flex items-center justify-between gap-3 border-b px-4 py-3"><h3 className="text-sm font-semibold">{title}</h3><button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400" onClick={() => onExpand(plot)}><Expand size={14}/><I18nText message="uiExpand"/></button></div>
    <button type="button" className="block w-full bg-white p-2 dark:bg-slate-100" onClick={() => onExpand(plot)} aria-label={`${t("plotExpand")} · ${title}`}><Image unoptimized src={plot.url} width={1100} height={780} alt={title} className="h-auto w-full object-contain"/></button>
  </section>;
}


function ClassPerformance({ model, onExpand }: { model: EvaluationModel; onExpand: (plot: Plot) => void }) {
  const { t, locale } = useLanguage();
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
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold"><I18nText message="uiClassPerformance"/></h2><p className="text-sm text-muted"><I18nText message="uiInspectMeasuredPerClassDetectionQuality"/></p></div><div className="inline-flex rounded-lg border bg-card p-1 text-sm"><button onClick={() => setSplit("validation")} className={`rounded-md px-3 py-1.5 ${split === "validation" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted"}`}><I18nText message="uiValidation"/></button><button onClick={() => setSplit("test")} className={`rounded-md px-3 py-1.5 ${split === "test" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted"}`}><I18nText message="uiHeldOutTest"/></button></div></div>
    {!evaluation ? <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted">{t(split === "test" ? "evaluationNoTestMetrics" : "evaluationNoValidationMetrics")}</div> : <>
      <div className="rounded-xl border bg-card p-4 shadow-sm"><h3 className="text-sm font-semibold"><I18nText message="uiMAPByClass"/></h3><p className="mb-4 text-xs text-muted"><I18nText message="uiEachClassKeepsItsProjectColorTheLighterBarShowsTheStricterMAP5095Measure"/></p>{rows.length ? <div className="max-h-[560px] overflow-y-auto"><div dir="ltr" style={{ height: Math.max(280, rows.length * 38) }}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 4" horizontal={false}/><XAxis type="number" domain={[0, 1]} tickFormatter={(value: number) => `${Math.round(value * 100)}%`} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis type="category" dataKey="name" width={105} tick={{ fill: "var(--foreground)", fontSize: 11 }}/><Tooltip contentStyle={chartTooltip} formatter={(value) => typeof value === "number" ? formatPercent(value, locale) : t("unavailable")}/><Legend wrapperStyle={{ fontSize: 11 }}/><Bar dataKey="mAP50" name="mAP50" radius={[0, 4, 4, 0]}>{rows.map((row) => <Cell key={row.index} fill={model.classColors[row.name] ?? "#2563eb"}/>)}</Bar><Bar dataKey="mAP50_95" name="mAP50–95" radius={[0, 4, 4, 0]}>{rows.map((row) => <Cell key={row.index} fill={model.classColors[row.name] ?? "#2563eb"} fillOpacity={0.55}/>)}</Bar></BarChart></ResponsiveContainer></div></div> : <p className="py-10 text-center text-sm text-muted"><I18nText message="uiNoClassesMatchThisSearch"/></p>}</div>
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="text-sm font-semibold"><I18nText message="uiDetailedClassMetrics"/></h3><p className="text-xs text-muted"><I18nText message="uiSortColumnsOrSearchClassNames"/></p></div><label className="relative"><Search size={15} className="absolute start-3 top-2.5 text-muted"/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("evaluationSearchClasses")} aria-label={t("evaluationSearchClasses")} className="w-52 rounded-md border bg-background py-2 ps-9 pe-3 text-sm"/></label></div><div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("uiDetailedClassMetrics")}><table className="w-full min-w-[640px] text-start text-sm"><thead className="bg-slate-50 text-xs text-muted dark:bg-slate-800/60"><tr>{(["name", ...metricMeta.map((item) => item.key)] as Array<"name" | MetricKey>).map((key) => <th key={key} aria-sort={sortKey === key ? descending ? "descending" : "ascending" : undefined} scope="col" className="px-4 py-3"><button className="inline-flex items-center gap-1 font-semibold" onClick={() => changeSort(key)}>{key === "name" ? t("evaluationClass") : metricMeta.find((item) => item.key === key)?.label}<ArrowUpDown size={12}/></button></th>)}</tr></thead><tbody>{rows.map((row: ClassScore) => <tr key={`${row.index}-${row.name}`} className="border-t hover:bg-slate-50 dark:hover:bg-slate-800/40"><th scope="row" className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-foreground/30" style={{ backgroundColor: model.classColors[row.name] ?? "#2563eb" }}/>{row.name}</span></th>{metricMeta.map((item) => <td key={item.key} className="px-4 py-3 tabular-nums">{formatPercent(row[item.key], locale)}</td>)}</tr>)}</tbody></table></div></div>
    </>}
    {model.confusionPlot && <PlotCard plot={model.confusionPlot} onExpand={onExpand}/>}
    {model.precisionRecallPlot && <PlotCard plot={model.precisionRecallPlot} onExpand={onExpand}/>}
    {!model.confusionPlot && !model.precisionRecallPlot && <p className="text-sm text-muted"><I18nText message="uiNoSavedConfusionMatrixOrPrecisionRecallImageIsAvailable"/></p>}
  </div>;
}

function CompareModels({ models, selectedId }: { models: EvaluationModel[]; selectedId: string }) {
  const { t, locale } = useLanguage();
  const [ids, setIds] = useState<string[]>(() => [selectedId, ...models.filter((item) => item.id !== selectedId).slice(0, 1).map((item) => item.id)]);
  const selected = ids.flatMap(id => models.filter(model => model.id === id));
  const baseline = selected[0];
  const differentDataset = selected.length > 1 && selected.some((item) => !baseline.datasetVersionId || item.datasetVersionId !== baseline.datasetVersionId);
  function toggle(id: string) { setIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]); }
  return <div className="space-y-5"><div><h2 className="text-lg font-semibold"><I18nText message="uiCompareModels"/></h2><p className="text-sm text-muted">{t("evaluationCompareHelp")}</p></div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{models.map((model) => <label key={model.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-sm ${ids.includes(model.id) ? "border-blue-500 ring-1 ring-blue-500/30" : ""}`}><input type="checkbox" checked={ids.includes(model.id)} onChange={() => toggle(model.id)} className="mt-1"/><span className="min-w-0"><span className="block truncate font-medium">{modelDisplayName({ name: model.storedName, architecture: model.architecture, createdAt: model.modelCreatedAt }, locale)}</span><span className="block text-xs text-muted">{model.projectName} · {formatUtcDate(model.trainingStartedAt, false, locale)}</span></span></label>)}</div>
    {selected.length < 2 ? <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted"><I18nText message="uiSelectTwoOrMoreModelsToCompareMeasuredResults"/></div> : <>
      {differentDataset && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">{t("evaluationDifferentData")}</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{selected.map((model, index) => {
        const sameDataset = !!baseline.datasetVersionId && baseline.datasetVersionId === model.datasetVersionId;
        return <article key={model.id} className={`rounded-xl border bg-card p-4 shadow-sm ${model.id === selectedId ? "border-blue-500" : ""}`}><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-medium uppercase tracking-wide text-muted">{index === 0 ? t("evaluationBaseline") : `${t("evaluationModelNumber")} ${index + 1}`}</p><h3 className="mt-1 font-semibold">{modelDisplayName({ name: model.storedName, architecture: model.architecture, createdAt: model.modelCreatedAt }, locale)}</h3></div><StatusBadge status={model.status}/></div><div className="mt-3"><QuickTestLink modelId={model.id} projectId={model.quickProjectId}/></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-y py-3 text-xs"><div><dt className="text-muted"><I18nText message="uiTrainingDate"/></dt><dd className="mt-1 font-medium">{formatUtcDate(model.trainingStartedAt, false, locale)}</dd></div><div><dt className="text-muted"><I18nText message="uiEpochsCompleted"/></dt><dd className="mt-1 font-medium">{model.epochsCompleted ?? t("unavailable")}</dd></div><div><dt className="text-muted"><I18nText message="uiDuration"/></dt><dd className="mt-1 font-medium">{formatDuration(model.durationSeconds, locale)}</dd></div><div><dt className="text-muted"><I18nText message="uiArchitecture"/></dt><dd className="mt-1 font-medium">{model.architecture ?? t("unavailable")}</dd></div><div><dt className="text-muted"><I18nText message="uiInitialization"/></dt><dd className="mt-1 font-medium">{model.configuration.init_mode == null ? t("unavailable") : trainingConfigValue(locale, "init_mode", model.configuration.init_mode)}</dd></div><div><dt className="text-muted"><I18nText message="uiDevice"/></dt><dd className="mt-1 font-medium">{model.configuration.device ?? t("unavailable")}</dd></div><div className="col-span-2"><dt className="text-muted"><I18nText message="uiDataset"/></dt><dd className="mt-1 font-medium">{model.datasetVersionId ? model.datasetName : t("modelNoDataset")}{!sameDataset && index > 0 ? ` · ${t("evaluationDifferentVersion")}` : ""}</dd></div></dl>
          {(["validation", "test"] as const).map((split) => <div key={split} className="mt-4"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t(split === "test" ? "uiHeldOutTest" : "uiValidation")}</h4>{metricMeta.map((metric) => {
            const value = model[split]?.scores[metric.key] ?? null;
            const base = baseline[split]?.scores[metric.key] ?? null;
            const delta = index === 0 ? null : metricDelta(base, value, sameDataset);
            return <div key={metric.key} className="flex items-center justify-between gap-3 border-t py-2 text-sm"><span className="inline-flex items-center gap-1 text-muted">{metric.label} <ScoreHelp metric={metric.key}/></span><span className="text-end font-semibold tabular-nums">{formatPercent(value, locale)}{delta !== null && <small className={`ms-2 text-xs ${delta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{delta >= 0 ? "+" : ""}{delta.toFixed(1)} pp</small>}</span></div>;
          })}{!model[split] && <p className="mt-1 text-xs text-muted"><I18nText message="uiNoSavedEvaluationForThisSplit"/></p>}</div>)}
        </article>;
      })}</div>
    </>}
  </div>;
}

export function EvaluationDashboard({ models, initialModelId }: { models: EvaluationModel[]; initialModelId?: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [allModels, setAllModels] = useState(models);
  const [selectedId, setSelectedId] = useState(initialModelId && models.some((item) => item.id === initialModelId) ? initialModelId : models[0]?.id ?? "");
  const [tab, setTab] = useState<Tab>("overview");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [expandedPlot, setExpandedPlot] = useState<Plot | null>(null);
  const model = allModels.find((item) => item.id === selectedId) ?? allModels[0];
  const filteredModels = allModels.filter((item) => `${item.name} ${item.projectName} ${item.architecture ?? ""}`.toLowerCase().includes(modelSearch.toLowerCase()));
  const history = model?.history ?? (model?.validation?.history.length ? model.validation.history : model?.test?.history ?? []);
  useEffect(() => { if (!expandedPlot) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setExpandedPlot(null); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [expandedPlot]);
  function choose(id: string) { setSelectedId(id); setSelectorOpen(false); setModelSearch(""); router.replace(`/evaluation?modelId=${encodeURIComponent(id)}`, { scroll: false }); }

  if (!model) return <div className="rounded-xl border border-dashed bg-card p-10 text-center"><Activity className="mx-auto mb-3 text-muted" size={28}/><h1 className="text-lg font-semibold"><I18nText message="uiNoEvaluatedModelsYet"/></h1><p className="mt-2 text-sm text-muted"><I18nText message="uiTrainOrRegisterAValidatedModelToSeeMeasuredEvaluationResults"/></p><Link href="/models" className="mt-4 inline-block text-sm font-medium text-blue-600 underline dark:text-blue-400"><I18nText message="uiOpenModelRegistry"/></Link></div>;

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400"><I18nText message="uiModelIntelligence"/></p><h1 className="mt-1 text-2xl font-semibold tracking-tight"><I18nText message="uiEvaluation"/></h1><p className="mt-1 text-sm text-muted"><I18nText message="uiMeasuredPerformanceFromSavedValidationAndHeldOutTestArtifacts"/></p></div><div className="relative w-full sm:w-80" onKeyDown={event => {
      if (event.key === "Escape" && selectorOpen) {
        event.preventDefault(); setSelectorOpen(false); event.currentTarget.querySelector("button")?.focus();
      }
    }}><p className="mb-1.5 text-xs font-medium text-muted"><I18nText message="uiSelectedModel"/></p><button type="button" aria-expanded={selectorOpen} aria-haspopup="listbox" onClick={() => setSelectorOpen(!selectorOpen)} className="flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-start shadow-sm hover:border-blue-500"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{modelDisplayName({ name: model.storedName, architecture: model.architecture, createdAt: model.modelCreatedAt }, locale)}</span><span className="block truncate text-xs text-muted">{model.projectName} · {model.architecture ?? t("evaluationArchitectureUnavailable")}</span></span><ChevronDown size={17} className="shrink-0 text-muted"/></button>{selectorOpen && <div className="absolute end-0 z-30 mt-2 w-full overflow-hidden rounded-xl border bg-card shadow-xl"><label className="relative block border-b"><Search size={15} className="absolute start-3 top-3.5 text-muted"/><input autoFocus aria-label={t("evaluationSearchModels")} type="search" value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder={t("evaluationSearchModels")} className="w-full bg-transparent py-3 ps-9 pe-3 text-sm outline-none"/></label><div role="listbox" aria-label={t("evaluationModels")} className="max-h-72 overflow-y-auto p-1">{filteredModels.map((item) => <button key={item.id} type="button" role="option" aria-selected={item.id === model.id} onClick={() => choose(item.id)} className={`w-full rounded-lg px-3 py-2 text-start hover:bg-slate-100 dark:hover:bg-slate-800 ${item.id === model.id ? "bg-blue-50 dark:bg-blue-950/40" : ""}`}><span className="block truncate text-sm font-medium">{modelDisplayName({ name: item.storedName, architecture: item.architecture, createdAt: item.modelCreatedAt }, locale)}</span><span className="block truncate text-xs text-muted">{item.projectName} · {formatUtcDate(item.trainingStartedAt, false, locale)} · {item.architecture ?? t("evaluationArchitectureUnavailable")} · {item.epochsCompleted ?? item.configuredEpochs ?? t("unavailable")} {t((item.epochsCompleted ?? item.configuredEpochs) === 1 ? "uiOneEpoch" : "uiEpochs")}</span></button>)}{!filteredModels.length && <p className="px-3 py-6 text-center text-sm text-muted"><I18nText message="uiNoMatchingModels"/></p>}</div></div>}</div></header>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <bdi className="text-sm font-medium">{modelDisplayName({name:model.storedName,architecture:model.architecture,createdAt:model.modelCreatedAt},locale)}</bdi>
      <QuickTestLink modelId={model.id} projectId={model.quickProjectId}/>
    </div>
    <nav role="tablist" aria-label={t("evaluationTabs")} className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">{tabs.map(({ key, icon: Icon }) => <button key={key} role="tab" id={"eval-" + key} tabIndex={tab === key ? 0 : -1} aria-selected={tab === key}
      aria-controls={tab === key ? "evaluation-panel" : undefined}
      onKeyDown={event => {
        const current = tabs.findIndex(item => item.key === key);
        const step = locale === "ar" ? -1 : 1;
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
          event.key === "ArrowLeft" ? current - step : event.key === "ArrowRight" ? current + step : null;
        if (next == null) return;
        event.preventDefault();
        const target = tabs[(next + tabs.length) % tabs.length].key;
        setTab(target);
        document.getElementById("eval-" + target)?.focus();
      }} onClick={() => setTab(key)} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${tab === key ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-muted hover:bg-slate-100 dark:hover:bg-slate-800"}`}><Icon size={16}/>{t(key === "overview" ? "overview" : key === "classes" ? "uiClassPerformance" : key === "history" ? "uiTrainingHistory" : "uiCompareModels")}</button>)}</nav><hr className="section-divider"/>

    {tab === "overview" && <div role="tabpanel" id="evaluation-panel" aria-labelledby={"eval-" + tab} tabIndex={0} className="space-y-6"><section className="rounded-2xl border bg-card p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold tracking-tight">{modelDisplayName({ name: model.storedName, architecture: model.architecture, createdAt: model.modelCreatedAt }, locale)}</h2><StatusBadge status={model.status}/></div><p className="mt-1 text-sm text-muted">{model.projectName} · {model.datasetVersionId ? model.datasetName : t("modelNoDataset")}</p></div><RenameModel id={model.id} name={model.name} onRenamed={(name) => setAllModels((current) => current.map((item) => item.id === model.id ? { ...item, name, storedName: name } : item))}/></div>
      <div className="mt-5 grid gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4"><div className="flex gap-3"><CalendarDays size={18} className="mt-0.5 text-blue-600"/><div><p className="text-xs text-muted"><I18nText message="uiTrainingDate"/></p><p className="text-sm font-medium">{formatUtcDate(model.trainingStartedAt, true, locale)}</p></div></div><div className="flex gap-3"><Clock3 size={18} className="mt-0.5 text-teal-600"/><div><p className="text-xs text-muted"><I18nText message="uiTrainingDuration"/></p><p className="text-sm font-medium">{formatDuration(model.durationSeconds, locale)}</p></div></div><div className="flex gap-3"><Activity size={18} className="mt-0.5 text-violet-600"/><div><p className="text-xs text-muted"><I18nText message="uiArchitectureEpochs"/></p><p className="text-sm font-medium">{model.architecture ?? t("unavailable")} · {model.epochsCompleted ?? model.configuredEpochs ?? t("unavailable")}</p></div></div><div className="flex gap-3"><Database size={18} className="mt-0.5 text-amber-600"/><div><p className="text-xs text-muted"><I18nText message="uiModelCreated"/></p><p className="text-sm font-medium">{formatUtcDate(model.modelCreatedAt, true, locale)}</p></div></div></div>
      <details className="mt-4 border-t pt-4 text-xs text-muted"><summary className="cursor-pointer font-medium text-foreground"><I18nText message="uiTechnicalDetails"/></summary><dl className="mt-3 grid gap-2 sm:grid-cols-2"><div><dt><I18nText message="uiModelID"/></dt><dd className="break-all font-mono">{model.id}</dd></div><div><dt><I18nText message="uiVersion"/></dt><dd className="break-all font-mono">{model.version}</dd></div><div><dt><I18nText message="uiArtifactKeyCheckpoint"/></dt><dd className="break-all font-mono">{model.artifactKey ?? t("unavailable")}</dd></div><div><dt><I18nText message="uiRunKey"/></dt><dd className="break-all font-mono">{model.runKey ?? t("unavailable")}</dd></div>{Object.entries(model.provenance).map(([key, value]) => <div key={key}><dt>{key}</dt><dd className="break-all font-mono">{value}</dd></div>)}</dl></details>
    </section>
    <MetricCards title={t("uiValidation")} subtitle={t("evaluationValidationHelp")} scores={model.validation?.scores ?? null}/>
    <MetricCards title={t("uiHeldOutTest")} subtitle={t("evaluationTestHelp")} scores={model.test?.scores ?? null}/>
    <section className="rounded-xl border bg-card p-4 shadow-sm"><h3 className="text-sm font-semibold"><I18nText message="uiTrainingConfiguration"/></h3><p className="mt-1 text-xs text-muted"><I18nText message="uiRecordedSettingsForThisExperiment"/></p>{Object.keys(model.configuration).length ? <TrainingConfiguration settings={model.configuration} autoConfig={model.autoConfig}/> : <p className="mt-4 text-sm text-muted"><I18nText message="uiNoTrainingConfigurationWasStoredForThisModel"/></p>}</section>
    {history.length ? <HistoryChart standalone key={model.id} group="map" history={history}/> : <><p className="text-sm text-muted">{t("uiNoEpochMetricsHaveBeenRecordedYet")}</p><TrainingArtifact url={model.trainingPlot?.url}/></>}
    </div>}

    {tab === "classes" && <div role="tabpanel" id="evaluation-panel" aria-labelledby={"eval-" + tab} tabIndex={0}><ClassPerformance key={model.id} model={model} onExpand={setExpandedPlot}/></div>}
    {tab === "history" && <div role="tabpanel" id="evaluation-panel" aria-labelledby={"eval-" + tab} tabIndex={0} className="min-w-0 space-y-5">
      <TrainingHistory key={model.id} history={history} url={model.hasRawMetrics ? `/api/models/${model.id}/metrics` : null}/>
      <TrainingArtifact url={model.trainingPlot?.url}/>
    </div>}
    {tab === "compare" && <div role="tabpanel" id="evaluation-panel" aria-labelledby={"eval-" + tab} tabIndex={0}><CompareModels key={model.id} models={allModels} selectedId={model.id}/></div>}

    {expandedPlot && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true" aria-label={plotTitle(expandedPlot, t)} onClick={() => setExpandedPlot(null)}><div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between border-b px-4 py-3"><h2 className="font-semibold">{plotTitle(expandedPlot, t)}</h2><button aria-label={t("evaluationCloseChart")} onClick={() => setExpandedPlot(null)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20}/></button></div><div className="overflow-auto bg-white p-3 dark:bg-slate-100"><Image unoptimized src={expandedPlot.url} width={1800} height={1300} alt={plotTitle(expandedPlot, t)} className="h-auto w-full object-contain"/></div></div></div>}
  </div>;
}
