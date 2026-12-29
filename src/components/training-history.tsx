"use client";
import { useRef, useState } from "react";
import { Download, Expand, Info, X } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { type HistoryMetric, type HistoryPoint, summarizeSeries } from "@/lib/evaluation-data";
import { type MessageKey } from "@/lib/i18n";

type Series = { label: MessageKey | "Precision" | "Recall" | "mAP50" | "mAP50–95"; help: MessageKey; style: number };
const series: Record<HistoryMetric, Series> = {
  trainBox: { label: "scienceBox", help: "scienceBoxHelp", style: 0 },
  trainClass: { label: "scienceCls", help: "scienceClsHelp", style: 1 },
  trainDfl: { label: "scienceDfl", help: "scienceDflHelp", style: 2 },
  valBox: { label: "scienceValBox", help: "scienceBoxHelp", style: 0 },
  valClass: { label: "scienceValCls", help: "scienceClsHelp", style: 1 },
  valDfl: { label: "scienceValDfl", help: "scienceDflHelp", style: 2 },
  mAP50: { label: "mAP50", help: "scienceMap50", style: 0 },
  mAP50_95: { label: "mAP50–95", help: "scienceMapRange", style: 1 },
  precision: { label: "Precision", help: "sciencePrecision", style: 2 },
  recall: { label: "Recall", help: "scienceRecall", style: 0 },
};
const strokes = [
  { color: "text-blue-700 dark:text-blue-400", dash: undefined },
  { color: "text-teal-700 dark:text-teal-300", dash: "8 4" },
  { color: "text-fuchsia-700 dark:text-fuchsia-400", dash: "2 4" },
];
const groups = {
  training: { title: "jobTrainingLosses", help: "scienceTrain", keys: ["trainBox", "trainClass", "trainDfl"] },
  validation: { title: "jobValidationLosses", help: "scienceVal", keys: ["valBox", "valClass", "valDfl"] },
  map: { title: "evaluationMapProgress", help: "evaluationMapHelp", keys: ["mAP50", "mAP50_95"] },
  pr: { title: "jobPrecisionRecall", help: "sciencePrNote", keys: ["precision", "recall"] },
} as const;
type Group = keyof typeof groups;

function Help({ label, message }: { label: string; message: MessageKey }) {
  const { t } = useLanguage();
  return <Tooltip label={label} content={t(message)} className="inline-flex size-6 shrink-0 items-center justify-center text-muted"><Info size={15}/></Tooltip>;
}

export function ScoreHelp({ metric }: { metric: "precision" | "recall" | "mAP50" | "mAP50_95" }) {
  return <Help label={series[metric].label} message={series[metric].help}/>;
}

function Plot({ history, group, large }: { history: HistoryPoint[]; group: Group; large: boolean }) {
  const { t, locale } = useLanguage();
  const [index, setIndex] = useState<number | null>(null);
  const { title, keys } = groups[group];
  const ratio = group === "map" || group === "pr";
  const fmt = new Intl.NumberFormat(locale, { maximumSignificantDigits: 10, style: ratio ? "percent" : "decimal" });
  const axis = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3, style: ratio ? "percent" : "decimal" });
  const epoch = new Intl.NumberFormat(locale);
  const n = history.length;
  const selected = Math.min(index ?? n - 1, n - 1);
  const active = history[selected];
  const start = history[0].epoch, span = history[n - 1].epoch - start;
  const x = (row: HistoryPoint) => span ? 100 * (row.epoch - start) / span : 50;
  const peak = history.reduce((max, row) => Math.max(max, ...keys.map(k => row[k] ?? 0)), 0);
  const ceiling = ratio || !peak ? 1 : peak * 1.05;
  const y = (value: number) => 100 * (1 - value / ceiling);
  const middle = Math.floor((n - 1) / 2);
  const ticks = n === 1 ? [0] : x(history[middle]) > 20 && x(history[middle]) < 80 ? [0, middle, n - 1] : [0, n - 1];
  const inspect = (element: HTMLDivElement, clientX: number) => {
    const bounds = element.getBoundingClientRect();
    const target = start + span * (clientX - bounds.left) / bounds.width;
    setIndex(history.reduce((best, row, i) => Math.abs(row.epoch - target) < Math.abs(history[best].epoch - target) ? i : best, 0));
  };
  const metricName = (key: HistoryMetric) => {
    const label = series[key].label;
    return label === "Precision" || label === "Recall" || label === "mAP50" || label === "mAP50–95" ? label : t(label);
  };
  return <>
    <p className="mt-2 text-xs text-muted">{t(ratio ? "historyScore" : "historyLoss")} · {t(ratio ? "historyHigher" : "historyLower")}</p>
    <div dir="ltr" className="me-4 ms-14 mt-5 mb-7">
      <div role="img" aria-label={t(title)} className={`relative cursor-crosshair touch-pan-y border-b border-s ${large ? "h-[50vh]" : "h-48"}`}
        onPointerMove={e => inspect(e.currentTarget, e.clientX)} onPointerDown={e => inspect(e.currentTarget, e.clientX)}>
        {[0, 1, 2, 3, 4].map(tick => <div key={tick} className="absolute w-full border-t border-dashed" style={{ bottom: tick * 25 + "%" }}>
          <span className="absolute right-full -translate-y-1/2 pe-2 text-[11px] tabular-nums text-muted">{axis.format(ceiling * tick / 4)}</span>
        </div>)}
        {ticks.map(i => <span key={i} className="absolute top-full mt-1 -translate-x-1/2 text-[11px] text-muted" style={{ left: x(history[i]) + "%" }}>{epoch.format(history[i].epoch)}</span>)}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {keys.map(key => {
            const style = strokes[series[key].style];
            const d = history.map((row, i) => {
              const value = row[key], prior = history[i - 1];
              const connect = prior?.[key] != null && row.epoch === prior.epoch + 1;
              return value == null ? "" : `${connect ? "L" : "M"}${x(row)} ${y(value)}`;
            }).join(" ");
            return <path key={key} d={d} className={style.color} stroke="currentColor" fill="none" strokeWidth="2.25" strokeDasharray={style.dash} vectorEffect="non-scaling-stroke"/>;
          })}
        </svg>
        <span className="absolute h-full border-l border-foreground/50" style={{ left: x(active) + "%" }}/>
        {keys.map(key => history.map((row, i) => {
          const value = row[key];
          if (value == null) return null;
          const isolated = (history[i - 1]?.[key] == null || history[i - 1].epoch !== row.epoch - 1) && (history[i + 1]?.[key] == null || history[i + 1].epoch !== row.epoch + 1);
          if (!isolated && n > 65 && i !== selected) return null;
          return <span key={key + i} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ${strokes[series[key].style].color} ${i === selected ? "size-2.5 ring-2 ring-card" : "size-1"}`}
            style={{ left: x(row) + "%", top: y(value) + "%" }}/>;
        }))}
      </div>
    </div>
    <label className="block text-center text-xs font-semibold">{t("jobEpoch")} <bdi>{epoch.format(active.epoch)}</bdi>
      <input type="range" dir="ltr" aria-label={t("historyPoint") + " · " + t(title)} aria-valuetext={epoch.format(active.epoch)}
        min={0} max={n-1} disabled={n === 1} value={selected} onChange={event => setIndex(Number(event.target.value))} className="mt-1 block w-full"/>
    </label>
    <div className="mt-2 divide-y rounded-lg border bg-background px-3 text-xs tabular-nums">
      {keys.map(key => {
        const { best, latest } = summarizeSeries(history, key);
        const name = metricName(key);
        const style = strokes[series[key].style];
        return <div key={key} className="py-2">
          <div className="flex flex-wrap items-center justify-between gap-x-2 font-semibold">
            <span className="flex min-w-0 items-center gap-1">
              <svg width="28" height="5" className={style.color + " shrink-0"} aria-hidden="true"><path d="M0 2.5H28" stroke="currentColor" strokeWidth="3" strokeDasharray={style.dash}/></svg>
              {name}<Help label={name} message={series[key].help}/>
            </span>
            <output aria-label={name + " · " + t("jobEpoch") + " " + active.epoch}><bdi>{active[key] == null ? t("unavailable") : fmt.format(active[key])}</bdi></output>
          </div>
          <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-muted">
            {[latest, best].map((point, i) => <span key={i}>{t(i ? "historyBest" : "historyLatest")} {point ? <><bdi>{fmt.format(point.value)}</bdi> · {t("jobEpoch")} {epoch.format(point.epoch)}</> : t("unavailable")}</span>)}
          </div>
        </div>;
      })}
    </div>
  </>;
}

export function HistoryChart({ history, group, standalone = false }: { history: HistoryPoint[]; group: Group; standalone?: boolean }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const { title, keys, help } = groups[group];
  const available = history.some(row => keys.some(key => row[key] != null));
  const heading = <h3 className="flex items-center text-sm font-semibold">{t(title)}<Help label={t(title)} message={help}/></h3>;
  return <section className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
    <div className="flex items-start justify-between gap-2">{heading}
      {available && <button type="button" className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline dark:text-blue-300" onClick={() => { setExpanded(true); dialog.current?.showModal(); }}><Expand size={14}/>{t("uiExpand")}</button>}
    </div>
    {standalone && available && history.length === 1 && <p className="mt-2 text-xs text-muted">{t("singleObservation")}</p>}
    {available ? <Plot history={history} group={group} large={false}/> : <p className="py-6 text-sm text-muted">{t("uiNoRecordedEpochValuesForThisChart")}</p>}
    <dialog ref={dialog} aria-label={t(title)} onClose={() => setExpanded(false)} className="m-auto max-h-[95dvh] w-[95vw] max-w-6xl overflow-auto rounded-xl border bg-card p-4 text-foreground backdrop:bg-slate-950/70">
      {expanded && <><div className="flex items-center justify-between gap-2">{heading}<button type="button" className="inline-flex items-center gap-1 text-sm" onClick={() => dialog.current?.close()}><X size={16}/>{t("evaluationCloseChart")}</button></div>
        <Plot history={history} group={group} large/></>}
    </dialog>
  </section>;
}

export function TrainingHistory({ history, url }: { history: HistoryPoint[]; url: string | null }) {
  const { t } = useLanguage();
  return <section className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">{t("uiTrainingHistory")}</h2>
      {url ? <a download="results.csv" href={url} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm font-medium hover:bg-background"><Download size={16}/>{t("historyCsv")}</a>
        : <span className="text-sm text-muted">{t("historyCsvMissing")}</span>}
    </div>
    <div className="space-y-1 text-sm text-muted">
      <p>{t("historyOrigin")}</p>
      {!!history.length && <><p>{t(history.length === 1 ? "singleObservation" : "historyHint")}</p><p className="text-xs">{t(url ? "historyRaw" : "historySaved")}</p></>}
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <strong>{t("historyTerms")}</strong>
      {[[t("jobEpoch"), "scienceEpoch"], ["IoU", "scienceIoU"], ["CIoU", "scienceCIoU"], ["Average Precision", "scienceAP"], [t("scienceOver"), "scienceOverHelp"]].map(([label, key]) =>
        <span className="inline-flex items-center" key={key}>{label}<Help label={label} message={key as MessageKey}/></span>)}
    </div>
    {history.length ? <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      {(["training", "validation", "map", "pr"] as const).map(group => <HistoryChart key={group} history={history} group={group}/>)}
    </div> : <p className="rounded-xl border border-dashed p-5 text-sm text-muted">{t("uiNoEpochMetricsHaveBeenRecordedYet")}</p>}
  </section>;
}
