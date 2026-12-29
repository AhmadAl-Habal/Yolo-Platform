"use client";
import { NavigationCard } from "./ui/navigation-card";
import { QuickTestLink } from "@/components/quick-test-link";

import { I18nJobName, useLanguage } from "@/components/language-provider";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { useState } from "react";
import Link from "next/link";
import { JobLogToggle } from "@/components/job-logs";
import { TrainingConfiguration } from "@/components/training-configuration";
import { type TrainingSummary, deviceLabel, observedDuration, storedSettings, trainingSummary } from "@/lib/training-summary";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { StatusBadge } from "@/components/ui/status-badge";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { ActionError } from "@/lib/action-error";
import { formatDuration, formatUtcDate, modelDisplayName } from "@/lib/model-presentation";

function readableConfiguration(value: string, fallback: string): string { try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return fallback; } }
const statusKeys: Record<string, MessageKey> = { QUEUED: "queued", RUNNING: "running", COMPLETED: "completed", FAILED: "failed", CANCELLED: "cancelled", INTERRUPTED: "interrupted", ARCHIVED: "archived" };
type Item = { projectId?:string; quickModelId?:string; training?: TrainingSummary; id: string; name: string; storedName: string | null; project: string; type: string; state: string; progress: number; createdAt: string; startedAt: string | null; finishedAt: string | null; error: string | null; errorCode?: string | null; archived: boolean; configurationJson: string; dataset?: string | null; model?: string | null; modelMetadata?: { name: string | null; architecture: string | null; createdAt: string } | null; resultModelId?: string | null };
function TrainingFacts({ item, summary }: { item: Item; summary: TrainingSummary }) {
  const { t, locale } = useLanguage();
  const { settings, durationSeconds, epochsCompleted } = summary;
  const unavailable = t("unavailable");
  const progress = Number.isFinite(item.progress) && item.progress >= 0 && item.progress <= 100 ? item.progress : null;
  const epochs = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? formatCount(value, locale) : "—";
  const duration = durationSeconds ?? observedDuration(item.startedAt, item.finishedAt);
  const facts = [
    [t("uiArchitecture"), String(settings.architecture ?? "").toUpperCase() || unavailable],
    [t("uiDevice"), deviceLabel(settings.device) ?? unavailable],
    [t("uiEpochs"), `${epochs(epochsCompleted)} / ${epochs(settings.epochs)}`],
    [t("historyDuration"), formatDuration(duration, locale)],
  ];
  return <>
    <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted">
      <bdi>{item.project}</bdi><span aria-hidden="true">·</span><bdi>{item.dataset || t("datasetUnavailableLabel")}</bdi>
    </p>
    <dl className="my-3 grid grid-cols-2 gap-3 rounded-lg bg-background p-3 sm:grid-cols-4">
      {facts.map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-1 font-semibold tabular-nums"><bdi dir={label === t("uiEpochs") ? "ltr" : "auto"}>{value}</bdi></dd></div>)}
    </dl>
    <div className="flex items-center gap-3 text-xs font-medium">
      {t("historyProgress")}
      {progress !== null && <progress className="h-2 min-w-0 flex-1 rounded-full accent-blue-600" aria-label={t("historyProgress")} value={progress} max={100}/>}
      <bdi className="tabular-nums">{progress === null ? unavailable : new Intl.NumberFormat(locale, {style:"percent", maximumFractionDigits:2}).format(progress / 100)}</bdi>
    </div>
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span>{t(item.startedAt ? "historyStarted" : "historyCreated")} <bdi>{formatUtcDate(item.startedAt ?? item.createdAt, true, locale)}</bdi></span>
      {(item.finishedAt || item.state === "COMPLETED") && <span>{t("historyFinished")} <bdi>{formatUtcDate(item.finishedAt, true, locale)}</bdi></span>}
    </p>
  </>;
}

export function JobHistory({ items, title }: { items: Item[]; title: string }) {
  const { t, locale } = useLanguage();
  const [query, setQuery] = useState(""), [status, setStatus] = useState("ALL"), [sort, setSort] = useState("newest"), [page, setPage] = useState(1), [message, setMessage] = useState("");
  const [messageKey, setMessageKey] = useState<MessageKey | null>(null);
  const [messageKind, setMessageKind] = useState<"error" | "retry">("error");
  const visible = items.filter((item) => (status === "ALL" || status === "ARCHIVED" ? status === "ALL" || item.archived : !item.archived && item.state === status) && `${item.name} ${item.project} ${item.model ?? ""} ${item.dataset ?? ""}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : sort === "name" ? a.name.localeCompare(b.name) : b.createdAt.localeCompare(a.createdAt));
  const pages = Math.max(1, Math.ceil(visible.length / 20));
  async function patch(item: Item, data: object) { try { const response = await fetch(`/api/jobs/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); if (!response.ok) throw new ActionError(jobErrorMessageKey((await response.json()).code) ?? "actionFailed"); window.location.reload(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("actionFailed"); } }
  async function remove(item: Item) { try { const response = await fetch(`/api/jobs/${item.id}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: item.name }) }); if (!response.ok) throw new ActionError(jobErrorMessageKey((await response.json()).code) ?? "actionFailed"); window.location.reload(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("actionFailed"); } }
  async function retry(item: Item) { try { const response = await fetch(`/api/jobs/${item.id}/retry`, { method: "POST" }); const value = await response.json(); if (!response.ok) throw new ActionError(jobErrorMessageKey(value.code) ?? "actionFailed"); setMessageKind("retry"); setMessageKey(null); setMessage(value.displayName ?? ""); window.location.reload(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("actionFailed"); } }
  return <section id={title === "Training" ? "training-history" : "prediction-history"} className="space-y-3"><h2 className="font-semibold">{t(title === "Training" ? "historyTraining" : "historyPrediction")}</h2><div className="filter-toolbar grow"><input type="search" aria-label={t("historySearch")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={t("historySearch")} className="min-w-48 flex-1 rounded-md border bg-background p-2 text-sm"/><select aria-label={t("historyFilter")} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="rounded-md border bg-background p-2 text-sm"><option value="ALL">{t("datasetAll")}</option>{["QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED", "ARCHIVED"].map((value) => <option key={value} value={value}>{t(statusKeys[value])}</option>)}</select><select aria-label={t("historySort")} value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-md border bg-background p-2 text-sm"><option value="newest">{t("uiNewest")}</option><option value="oldest">{t("uiOldest")}</option><option value="name">{t("uiName")}</option></select></div>
    {(message || messageKey) && <p role={messageKind === "error" ? "alert" : "status"} className="rounded-lg border p-3 text-sm">
      {t(messageKey ?? (messageKind === "retry" ? "historyRetryCreated" : "actionFailed"))} <bdi>{message}</bdi>
    </p>}
    <div className="space-y-3">
      {visible.slice((page - 1) * 20, page * 20).map(item => {
        const training = item.type === "TRAINING";
        const summary = training ? item.training ?? trainingSummary(storedSettings(item.configurationJson)) : null;
        return <NavigationCard enabled={training || item.state === "COMPLETED"} id={`job-${item.id}`} key={item.id} className="min-w-0 rounded-xl border bg-card p-4 text-sm shadow-sm [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="min-w-0 text-base font-semibold leading-6"><bdi><I18nJobName name={item.storedName} type={item.type} createdAt={item.createdAt}/></bdi></h3>
            <div className="flex flex-wrap gap-1">{item.archived && <StatusBadge status="ARCHIVED"/>}<StatusBadge status={item.state}/></div>
          </div>
          {summary ? <TrainingFacts item={item} summary={summary}/> : <><p className="mt-1 text-muted">{item.project}{item.dataset ? ` · ${item.dataset}` : ""}{item.model ? ` · ${item.modelMetadata ? modelDisplayName(item.modelMetadata, locale) : item.model}` : ""}</p><p className="mt-1 text-xs text-muted">{t("historyCreated")} {formatUtcDate(item.createdAt, true, locale)} · {t("historyStarted")} {formatUtcDate(item.startedAt, true, locale)} · {t("historyFinished")} {formatUtcDate(item.finishedAt, true, locale)} · {t("historyDuration")} {item.startedAt && item.finishedAt ? formatDuration((new Date(item.finishedAt).getTime() - new Date(item.startedAt).getTime()) / 1000, locale) : t("unavailable")}</p><p className="mt-1 text-xs text-muted">{item.type === "TRAINING" || item.state === "COMPLETED" ? `${t("historyProgress")} ${item.progress}% · ` : ""}{statusKeys[item.state] ? t(statusKeys[item.state]) : item.state}</p></>}
          {item.error && <div role="alert" className="mt-2 text-red-700 dark:text-red-300">
            <p>{t(training ? "trainingJobProblem" : "predictionJobFailed")}</p><p>{t(jobErrorMessageKey(item.errorCode) ?? "engineUpstreamFailure")}</p>
          </div>}
          <JobLogToggle id={item.id}>
            {training && <Link className="rounded-md bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700" data-card-primary href={`/training-jobs/${item.id}`}>{t("historyMonitor")}</Link>}
            {training && item.state === "INTERRUPTED" && !item.archived && <Link className="rounded-md border px-3 py-2" href={`/training-jobs?resume=${item.id}`}>{t("uiResumeInterruptedRun")}</Link>}
            {!training && item.state === "COMPLETED" && <Link className="rounded-md border px-3 py-2" data-card-primary href={`/results/${item.id}`}>{t("historyOpenResult")}</Link>}
            {item.quickModelId && <QuickTestLink modelId={item.quickModelId} projectId={item.projectId}/>}
            {item.resultModelId && <Link className="rounded-md border px-3 py-2 hover:bg-background" href={`/evaluation?modelId=${item.resultModelId}`}>{t("uiOpenEvaluation")}</Link>}
          </JobLogToggle>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t pt-3 text-sm">
            <details className="min-w-0 open:w-full"><summary className="cursor-pointer font-medium text-muted">{t("historyConfig")}</summary>
              {summary ? <TrainingConfiguration settings={summary.settings} autoConfig={summary.autoConfig}/> :
                <pre dir="ltr" className="mt-2 max-h-64 overflow-auto rounded-lg border bg-background p-2 text-xs">{readableConfiguration(item.configurationJson, t("historyConfigMissing"))}</pre>}
            </details>
            <details className="min-w-0 open:w-full"><summary className="cursor-pointer font-medium text-muted">{t("moreJobActions")}</summary>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => { const name = window.prompt(t("historyJobName"), item.name); if (name) patch(item, { name: name.trim() }).catch((error) => { setMessageKind("error"); setMessageKey(error instanceof ActionError ? error.messageKey : "actionFailed"); setMessage(""); }); }}>{t("uiRename")}</Button>
                <Link className="rounded-md border px-3 py-2" href={`/${item.type === "TRAINING" ? "training-jobs" : "analysis-jobs"}?duplicate=${item.id}`}>{t("historyDuplicate")}</Link>{["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(item.state) && <ConfirmAction label={t("historyRetry")} title={`${t("historyRetry")} ${item.name}?`} description={t("historyRetryHelp")} onConfirm={() => retry(item)}/>}<ConfirmAction label={t(item.archived ? "modelRestore" : "modelArchive")} title={`${t(item.archived ? "modelRestore" : "modelArchive")} ${item.name}?`} description={t("historyArchiveHelp")} onConfirm={() => patch(item, { archived: !item.archived })}/>
                <ConfirmAction destructive label={t("modelDelete")} title={`${t("modelDelete")} ${item.name}?`} description={t("historyDeleteHelp")} onConfirm={() => remove(item)}/>
              </div>
            </details>
          </div>
        </NavigationCard>;
      })}
    </div>
    {!visible.length && <p className="rounded-xl border p-5 text-sm text-muted">{t("historyNoMatches")}</p>}<div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{formatCount(visible.length, locale)} {t("historyJobs")} · {t("labelPage")} {formatCount(page, locale)} {t("labelOf")} {formatCount(pages, locale)}</span><div className="flex gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("uiPrevious")}</Button><Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("uiNext")}</Button></div></div></section>;
}
