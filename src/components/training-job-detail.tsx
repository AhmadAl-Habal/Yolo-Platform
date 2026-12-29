"use client";
import { QuickTestLink } from "@/components/quick-test-link";

import { FineTuneLink, TrainingConfiguration } from "@/components/training-configuration";
import { TrainingArtifact } from "@/components/training-artifact";
import { LogOutput } from "@/components/job-logs";
import { trainingSummary, observedDuration, deviceLabel, type TrainingSummary } from "@/lib/training-summary";
import { I18nText, useLanguage } from "@/components/language-provider";


import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { preflightMessage } from "@/lib/training-preflight-copy";
import { TrainingHistory } from "@/components/training-history";
import { trainingHistory } from "@/lib/evaluation-data";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type { MessageKey } from "@/lib/i18n";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { formatDuration, formatUtcDate } from "@/lib/model-presentation";

type Job = { id: string; displayName: string; name?: string | null; createdAt?: string; state: string; progress: number; error?: string | null; startedAt?: string | null; finishedAt?: string | null;
  engine?: { epoch?: number; epochs?: number; elapsedSeconds?: number; estimatedRemainingSeconds?: number; latestMetrics?: Record<string, number>;
    processMemoryBytes?: number; gpuMemoryBytes?: number | null; systemCpuPercent?: number; systemRamPercent?: number } };
type Monitor = { hasRawMetrics?: boolean; metrics: Record<string, number>[]; log: string; nextLogOffset: number; runKey: string; configuration: Record<string, unknown>;
  resultModelId: string | null; lastGpuMemoryBytes: number | null; validation: Record<string, unknown> | null; test: Record<string, unknown> | null; run: Record<string, unknown> | null };

export function TrainingJobDetail({ initial, observation }: { initial: Job; observation?: TrainingSummary }) {
  const { t, locale } = useLanguage();
  const [job, setJob] = useState(initial), [monitor, setMonitor] = useState<Monitor | null>(null), [log, setLog] = useState(""), [error, setError] = useState<{ key: MessageKey; detail?: string } | null>(null);
  const [cancelPending, setCancelPending] = useState(false);
  const offset = useRef(0);
  const checked = useRef<string | null>(null);
  const [quickProjectId,setQuickProjectId] = useState<string | null>(null);
  useEffect(() => {
    let active = true, refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const [jobResponse, monitorResponse] = await Promise.all([fetch(`/api/jobs/${initial.id}`, { cache: "no-store" }), fetch(`/api/jobs/${initial.id}/monitor?logOffset=${offset.current}${checked.current ? "" : "&checkModel=1"}`, { cache: "no-store" })]);
        if (!jobResponse.ok || !monitorResponse.ok) { const failed = !jobResponse.ok ? jobResponse : monitorResponse; const body = await failed.json().catch(() => ({})); if (active) setError({ key: jobErrorMessageKey(body.code) ?? "jobMonitorFailed" }); return; }
        const nextJob = await jobResponse.json(), nextMonitor = await monitorResponse.json();
        if (!active) return;
        if (nextMonitor.resultModelId !== checked.current || nextMonitor.quickProjectId !== undefined) {
          checked.current = nextMonitor.quickProjectId === undefined ? null : nextMonitor.resultModelId;
          setQuickProjectId(nextMonitor.quickProjectId ?? null);
        }
        setJob(nextJob); setMonitor(nextMonitor); setError(null);
        if (nextMonitor.nextLogOffset < offset.current) setLog(nextMonitor.log);
        else if (nextMonitor.log) setLog((current) => (current + nextMonitor.log).slice(-100_000));
        offset.current = nextMonitor.nextLogOffset;
      } catch { if (active) setError({ key: "jobMonitorFailed" }); }
      finally { refreshing = false; }
    };
    refresh(); const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [initial.id]);
  async function cancel() { setCancelPending(true); try { const response = await fetch(`/api/jobs/${job.id}`, { method: "POST" }); const value = await response.json(); if (!response.ok) { setError({ key: jobErrorMessageKey(value.code) ?? "jobCancelFailed" }); return; } setJob((current) => ({ ...current, state: value.state })); } catch { setError({ key: "jobCancelFailed" }); } finally { setCancelPending(false); } }
  const config = monitor?.configuration ?? {};
  const warningCodes = Array.isArray(config.preflightWarningCodes) ? config.preflightWarningCodes : [];
  const warnings = Array.isArray(config.preflightWarnings) ? config.preflightWarnings : [];
  const allMetrics = trainingHistory(monitor?.metrics ?? []);
  const { settings, autoConfig, durationSeconds, epochsCompleted } = trainingSummary(config, monitor?.run, job.engine);
  // An interrupted job's run directory can later be extended by a new resume job.
  const interrupted = job.state === "INTERRUPTED";
  const elapsed = (interrupted ? observation?.durationSeconds ?? job.engine?.elapsedSeconds : durationSeconds) ?? observedDuration(job.startedAt, job.finishedAt);
  const epoch = interrupted ? observation?.epochsCompleted ?? job.engine?.epoch : job.engine?.epoch ?? epochsCompleted ?? allMetrics.at(-1)?.epoch;
  const continued = interrupted && epoch != null && (allMetrics.at(-1)?.epoch ?? 0) > epoch;
  const metrics = continued ? allMetrics.filter(row => row.epoch <= epoch) : allMetrics;
  const [showLog, setShowLog] = useState(false);
  return <div className="space-y-5"><section className="rounded-xl border bg-card p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mt-1 text-sm text-muted">{t("jobStarted")} {formatUtcDate(job.startedAt, true, locale)} · {t("jobFinished")} {formatUtcDate(job.finishedAt, true, locale)}</p></div><StatusBadge status={cancelPending ? "CANCELLING" : job.state}/></div>
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">{[[t("jobEpoch"), `${epoch ?? "—"} / ${settings.epochs ?? "—"}`], [t("jobProgress"), `${job.progress}%`], [t("jobElapsed"), elapsed !== null ? formatDuration(elapsed, locale) : t("unavailable")], [t("jobRemaining"), ["RUNNING","QUEUED"].includes(job.state) && job.engine?.estimatedRemainingSeconds != null ? `≈${formatDuration(job.engine.estimatedRemainingSeconds, locale)}` : t("unavailable")], [t("device"), deviceLabel(settings.device) ?? t("unavailable")], [t("jobGpuMemory"), (job.engine?.gpuMemoryBytes ?? monitor?.lastGpuMemoryBytes) != null ? `${((job.engine?.gpuMemoryBytes ?? monitor?.lastGpuMemoryBytes ?? 0) / 1024 ** 3).toFixed(2)} GiB` : t("unavailable")], [t("jobProcessRam"), job.engine?.processMemoryBytes != null ? `${(job.engine.processMemoryBytes / 1024 ** 3).toFixed(2)} GiB` : t("unavailable")], [t("jobSystemCpu"), job.engine?.systemCpuPercent !== undefined ? `${job.engine.systemCpuPercent}%` : t("unavailable")], [t("jobSystemRam"), job.engine?.systemRamPercent !== undefined ? `${job.engine.systemRamPercent}%` : t("unavailable")]].filter(([label, value]) => label === t("device") || label === t("jobElapsed") || value !== t("unavailable")).map(([label, value]) => <div key={label} className="rounded-lg border bg-background p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 font-semibold"><bdi dir={label === t("jobEpoch") ? "ltr" : "auto"}>{value}</bdi></p></div>)}</div>
    <progress aria-label={t("jobProgress")} className="mt-4 w-full" max={100} value={job.progress}/>{job.error && <div role="alert" className="mt-2 text-sm text-red-600"><p>{t("trainingJobProblem")}</p><p>{t(jobErrorMessageKey(job.error) ?? "engineUpstreamFailure")}</p></div>}{error && <div role="alert" className="mt-2 text-sm text-red-600"><p>{t(error.key)}</p>{error.detail && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{error.detail}</p></details>}</div>}
    <div className="mt-4 flex flex-wrap gap-2">{["QUEUED", "RUNNING"].includes(job.state) && <Button variant="outline" disabled={cancelPending} onClick={cancel}>{t(cancelPending ? "jobCancelling" : "jobCancel")}</Button>}{monitor?.resultModelId && <><Link className="rounded-md border px-3 py-2 text-sm" href={`/evaluation?modelId=${monitor.resultModelId}`}><I18nText message="uiOpenEvaluation"/></Link>{quickProjectId && <Link className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700" href={`/analysis-jobs?modelId=${monitor.resultModelId}`}>{t("startPrediction")}</Link>}<QuickTestLink modelId={monitor.resultModelId} projectId={quickProjectId}/><Link className="rounded-md border px-3 py-2 text-sm" href={`/models?modelId=${monitor.resultModelId}`}><I18nText message="uiModelRegistryExport"/></Link><FineTuneLink modelId={monitor.resultModelId}/></>}{job.state === "INTERRUPTED" && <Link className="rounded-md border px-3 py-2 text-sm" href={`/training-jobs?resume=${job.id}`}>{t("uiResumeInterruptedRun")}</Link>}{job.state === "COMPLETED" && <Link className="rounded-md border px-3 py-2 text-sm" href={`/training-jobs?duplicate=${job.id}`}><I18nText message="uiDuplicateSettings"/></Link>}</div>
  </section>
  {warningCodes.length > 0 && <section className="rounded-xl border bg-card p-4 text-sm">
    <h3 className="font-semibold">{t("trainingWarnings")}</h3>
    {warningCodes.map((code, index) => <p key={index}>{preflightMessage(locale, code, warnings[index])}</p>)}
  </section>}
  {monitor && <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">{t("uiTrainingConfiguration")}</h2>
    <TrainingConfiguration settings={settings} autoConfig={autoConfig}/>
  </section>}
  {continued && <p className="text-sm text-muted">{t("continuedHistory")}</p>}
  <hr className="section-divider"/><TrainingHistory history={metrics} url={monitor?.hasRawMetrics ? `/api/jobs/${job.id}/monitor?download=results.csv` : null}/>
  {monitor?.resultModelId && <TrainingArtifact url={`/api/models/${monitor.resultModelId}/plots/results.png`}/>}
  <details className="min-w-0 rounded-xl border bg-card p-4" onToggle={event => setShowLog(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">{t("uiLiveWorkerLog")}</summary>
    {showLog && <LogOutput text={log} label={t("uiLiveWorkerLog")}/>}
  </details>
  <details className="rounded-xl border bg-card p-5 text-sm"><summary className="cursor-pointer font-semibold"><I18nText message="uiReproducibilityAndTechnicalDetails"/></summary><pre dir="ltr" className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-3 text-xs [overflow-wrap:anywhere]">{JSON.stringify({ configuration: config, run: monitor?.run, validation: monitor?.validation, test: monitor?.test }, null, 2)}</pre></details>
  </div>;
}
