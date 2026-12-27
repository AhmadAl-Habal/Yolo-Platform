"use client";
import { I18nText, I18nJobName, useLanguage } from "@/components/language-provider";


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

export function TrainingJobDetail({ initial }: { initial: Job }) {
  const { t, locale } = useLanguage();
  const [job, setJob] = useState(initial), [monitor, setMonitor] = useState<Monitor | null>(null), [log, setLog] = useState(""), [error, setError] = useState<{ key: MessageKey; detail?: string } | null>(null);
  const [cancelPending, setCancelPending] = useState(false);
  const offset = useRef(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [jobResponse, monitorResponse] = await Promise.all([fetch(`/api/jobs/${initial.id}`, { cache: "no-store" }), fetch(`/api/jobs/${initial.id}/monitor?logOffset=${offset.current}`, { cache: "no-store" })]);
        if (!jobResponse.ok || !monitorResponse.ok) { const failed = !jobResponse.ok ? jobResponse : monitorResponse; const body = await failed.json().catch(() => ({})); if (active) setError({ key: jobErrorMessageKey(body.code) ?? "jobMonitorFailed" }); return; }
        const nextJob = await jobResponse.json(), nextMonitor = await monitorResponse.json();
        if (!active) return;
        setJob(nextJob); setMonitor(nextMonitor); setError(null);
        if (nextMonitor.nextLogOffset < offset.current) setLog(nextMonitor.log);
        else if (nextMonitor.log) setLog((current) => (current + nextMonitor.log).slice(-100_000));
        offset.current = nextMonitor.nextLogOffset;
      } catch { if (active) setError({ key: "jobMonitorFailed" }); }
    };
    refresh(); const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [initial.id]);
  async function cancel() { setCancelPending(true); try { const response = await fetch(`/api/jobs/${job.id}`, { method: "POST" }); const value = await response.json(); if (!response.ok) { setError({ key: jobErrorMessageKey(value.code) ?? "jobCancelFailed" }); return; } setJob((current) => ({ ...current, state: value.state })); } catch { setError({ key: "jobCancelFailed" }); } finally { setCancelPending(false); } }
  const config = monitor?.configuration ?? {};
  const warningCodes = Array.isArray(config.preflightWarningCodes) ? config.preflightWarningCodes : [];
  const warnings = Array.isArray(config.preflightWarnings) ? config.preflightWarnings : [];
  const metrics = trainingHistory(monitor?.metrics ?? []);
  const elapsed = job.engine?.elapsedSeconds ?? (job.startedAt ? ((job.finishedAt ? new Date(job.finishedAt) : new Date()).getTime() - new Date(job.startedAt).getTime()) / 1000 : null);
  return <div className="space-y-5"><section className="rounded-xl border bg-card p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">{job.createdAt ? <I18nJobName name={job.name ?? null} type="TRAINING" createdAt={job.createdAt}/> : job.displayName}</h2><p className="mt-1 text-sm text-muted">{t("jobStarted")} {formatUtcDate(job.startedAt, true, locale)} · {t("jobFinished")} {formatUtcDate(job.finishedAt, true, locale)}</p></div><StatusBadge status={cancelPending ? "CANCELLING" : job.state}/></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[[t("jobEpoch"), job.engine?.epoch ? `${job.engine.epoch} / ${job.engine.epochs ?? config.epochs ?? "?"}` : `${metrics.at(-1)?.epoch ?? 0} / ${config.epochs ?? "?"}`], [t("jobProgress"), `${job.progress}%`], [t("jobElapsed"), elapsed !== null ? formatDuration(elapsed, locale) : t("unavailable")], [t("jobRemaining"), job.engine?.estimatedRemainingSeconds !== undefined ? `≈${formatDuration(job.engine.estimatedRemainingSeconds, locale)}` : t("unavailable")], [t("device"), String(config.device ?? t("unavailable"))], [t("jobGpuMemory"), (job.engine?.gpuMemoryBytes ?? monitor?.lastGpuMemoryBytes) ? `${((job.engine?.gpuMemoryBytes ?? monitor?.lastGpuMemoryBytes ?? 0) / 1024 ** 3).toFixed(2)} GiB` : t("unavailable")], [t("jobProcessRam"), job.engine?.processMemoryBytes ? `${(job.engine.processMemoryBytes / 1024 ** 3).toFixed(2)} GiB` : t("unavailable")], [t("jobSystemCpu"), job.engine?.systemCpuPercent !== undefined ? `${job.engine.systemCpuPercent}%` : t("unavailable")], [t("jobSystemRam"), job.engine?.systemRamPercent !== undefined ? `${job.engine.systemRamPercent}%` : t("unavailable")]].map(([label, value]) => <div key={label} className="rounded-lg border bg-background p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 font-semibold">{value}</p></div>)}</div>
    <progress className="mt-4 w-full" max={100} value={job.progress}/>{job.error && <div role="alert" className="mt-2 text-sm text-red-600"><p>{t("predictionJobFailed")}</p><p>{t("engineUpstreamFailure")}</p></div>}{error && <div role="alert" className="mt-2 text-sm text-red-600"><p>{t(error.key)}</p>{error.detail && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{error.detail}</p></details>}</div>}
    <div className="mt-4 flex flex-wrap gap-2">{["QUEUED", "RUNNING"].includes(job.state) && <Button variant="outline" disabled={cancelPending} onClick={cancel}>{t(cancelPending ? "jobCancelling" : "jobCancel")}</Button>}{monitor?.resultModelId && <><Link className="rounded-md border px-3 py-2 text-sm" href={`/evaluation?modelId=${monitor.resultModelId}`}><I18nText message="uiOpenEvaluation"/></Link><Link className="rounded-md border px-3 py-2 text-sm" href={`/quick-test?modelId=${monitor.resultModelId}`}><I18nText message="uiQuickTest"/></Link><Link className="rounded-md border px-3 py-2 text-sm" href={`/models?modelId=${monitor.resultModelId}`}><I18nText message="uiModelRegistryExport"/></Link><Link className="rounded-md border px-3 py-2 text-sm" href={`/training-jobs?fromModelId=${monitor.resultModelId}`}><I18nText message="uiFineTuneThisModel"/></Link></>}{job.state === "INTERRUPTED" && <Link className="rounded-md border px-3 py-2 text-sm" href={`/training-jobs?resume=${job.id}`}>{t("uiResumeInterruptedRun")}</Link>}{job.state === "COMPLETED" && <Link className="rounded-md border px-3 py-2 text-sm" href={`/training-jobs?duplicate=${job.id}`}><I18nText message="uiDuplicateSettings"/></Link>}</div>
  </section>
  {warningCodes.length > 0 && <section className="rounded-xl border bg-card p-4 text-sm">
    <h3 className="font-semibold">{t("trainingWarnings")}</h3>
    {warningCodes.map((code, index) => <p key={index}>{preflightMessage(locale, code, warnings[index])}</p>)}
  </section>}
  <TrainingHistory history={metrics} url={monitor?.hasRawMetrics ? `/api/jobs/${job.id}/monitor?download=results.csv` : null}/>
  <section className="rounded-xl border bg-card p-5"><h3 className="font-semibold"><I18nText message="uiLiveWorkerLog"/></h3><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-3 font-mono text-xs">{log || t("jobNoOutput")}</pre></section>
  <details className="rounded-xl border bg-card p-5 text-sm"><summary className="cursor-pointer font-semibold"><I18nText message="uiReproducibilityAndTechnicalDetails"/></summary><pre className="mt-3 overflow-auto rounded-lg border bg-background p-3 text-xs">{JSON.stringify({ configuration: config, run: monitor?.run, validation: monitor?.validation, test: monitor?.test }, null, 2)}</pre></details>
  </div>;
}
