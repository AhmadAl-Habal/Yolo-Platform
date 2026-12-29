"use client";
import { useKnowledgeEnabled } from "@/components/optional-features";
import { I18nText, useLanguage } from "@/components/language-provider";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ResultViewer, type ManualLink, type Predictions } from "@/components/result-viewer";
import type { KnowledgeView } from "@/server/knowledge/linking";
import { type IdentifierConfig } from "@/components/identifier-config-fields";
import { uploadFormData } from "@/lib/upload";
import type { MessageKey } from "@/lib/i18n";
import { StatusBadge } from "@/components/ui/status-badge";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import type { useComputeDevice } from "@/components/compute-device";

type Result = { id: string; state: string; error?: string | null; engineDisconnected?: boolean; progress: number; saved: boolean; predictions: Predictions | null; knowledge: KnowledgeView | null; imageInfo: Record<string, { fileName: string; source?: string; batch?: string }>; classColors: Record<string, string> };
export function QuickTestModel({ enabled, modelId, modelLabel, hardware, identifierConfig, ocrBlock, onWorking, onReview, onSaved }: {
  enabled: boolean; modelId: string; modelLabel: string; hardware: ReturnType<typeof useComputeDevice>;
  identifierConfig: IdentifierConfig | null; ocrBlock: MessageKey | null;
  onWorking: (active: boolean) => void; onReview: (unsaved: boolean) => void; onSaved: () => void;
}) {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState<string | null>(null);
  const knowledge = useKnowledgeEnabled();
  const { device } = hardware;
  const [jobId, setJobId] = useState<string | null>(null), [result, setResult] = useState<Result | null>(null);
  const [manualLinks, setManualLinks] = useState<ManualLink[]>([]);
  const [outputLabel, setOutputLabel] = useState("");
  const [reviewBusy,setReviewBusy] = useState(false);
  const saveLock = useRef(false);
  const submitLock = useRef(false);

  const active = !!jobId && !["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result?.state ?? "");
  const [status, setStatus] = useState<MessageKey | null>(null), [error, setError] = useState<{ key: MessageKey; detail?: string } | null>(null), [busy, setBusy] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const unsaved = result?.state === "COMPLETED" && !result.saved;
  useEffect(() => onReview(unsaved), [onReview, unsaved]);
  useEffect(() => onWorking(busy || active || reviewBusy), [busy, active, reviewBusy, onWorking]);
  useEffect(() => { if (!file) return; const url = URL.createObjectURL(file); const timer = window.setTimeout(() => setPreview(url), 0); return () => { window.clearTimeout(timer); URL.revokeObjectURL(url); }; }, [file]);
  useEffect(() => {
    if (!jobId || !active) return;
    const controller = new AbortController();
    let pending = false;
    async function poll() {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch(`/api/quick-tests/${jobId}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          // Only a confirmed missing job releases the shared submission lock.
          if (response.status === 404 && body.code === "QUICK_NOT_FOUND") {
            setJobId(null);
            setResult(null);
            setStatus(null);
            setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" });
          } else setError({ key: jobErrorMessageKey(body.code) ?? "quickPollFailed" });
          return;
        }
        setResult(body);
        setError(current => current?.key === "quickPollFailed" ? null : current);
      } catch {
        if (!controller.signal.aborted) setError({ key: "quickPollFailed" });
      } finally { pending = false; }
    }
    void poll();
    const timer = window.setInterval(poll, 1800);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [jobId, active]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!enabled || submitLock.current || reviewBusy || active || ocrBlock || hardware.state !== "ready") return; if (!file || !modelId || busy) { setError({ key: "quickSelect" }); return; }
    if (unsaved && !window.confirm(t("replaceQuick"))) return;
    setOutputLabel(modelLabel);
    submitLock.current = true; setBusy(true); setError(null); setStatus("quickUploading"); setUploadPercent(null); setJobId(null); setResult(null); setManualLinks([]);
    const form = new FormData(); form.set("modelId", modelId); form.set("image", file); form.set("device", device);
    if (identifierConfig) form.set("identifierConfig", JSON.stringify(identifierConfig));
    try { const response = await uploadFormData("/api/quick-tests", form, { onProgress: setUploadPercent, onUploaded: () => setStatus("quickValidating") }); const body = response.body as { code?: string; jobId?: string }; if (!response.ok || !body.jobId) { setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" }); return; } setJobId(body.jobId); setStatus("quickQueued"); }
    catch { setError({ key: "quickFailure" }); } finally { submitLock.current = false; setBusy(false); }
  }
  async function cancel() { if (!jobId || busy) return; setBusy(true); try { const response = await fetch(`/api/jobs/${jobId}`, { method: "POST" }); if (!response.ok) { const body = await response.json().catch(() => ({})); setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" }); return; } setStatus("quickCancelRequested"); } catch { setError({ key: "quickFailure" }); } finally { setBusy(false); } }
  async function save() {
    if (reviewBusy || !jobId || saveLock.current || result?.saved) return;
    saveLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const url = `/api/quick-tests/${jobId}`;
      const response = await fetch(url, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ manualLinks: knowledge ? manualLinks : [] }),
      });
      const body = await response.json();
      if (!response.ok || body.saved !== true) {
        setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" });
        return;
      }
      setStatus("quickSaved");
      onSaved();
      try {
        const refreshed = await fetch(url, { cache: "no-store" });
        const latest = await refreshed.json();
        if (!refreshed.ok || latest.saved !== true) throw new Error();
        setResult(latest);
      } catch {
        // The save committed. Offer the saved page without rendering an outdated snapshot.
        setResult(current => current && ({ ...current, saved: true, predictions: null }));
        setError({ key: "quickPollFailed" });
      }
    } catch {
      setError({ key: "quickFailure" });
    } finally {
      saveLock.current = false;
      setBusy(false);
    }
  }
  // The setting can change in another tab while a save is in flight.
  const visibleError = !knowledge && error && ["quickRecordUnavailable", "quickTooManyLinks", "quickLinkInvalid"].includes(error.key)
    ? { key: "quickSaveFailed" as const, detail: undefined } : error;
  const reason = active || busy || reviewBusy ? null : !enabled ? "reasonAwaiting"
    : !modelId ? "reasonModel" : hardware.state === "checking" ? "reasonChecking"
    : hardware.state === "offline" ? "reasonOffline" : ocrBlock ?? (!file ? "quickSelect" : null);
  return <div className="space-y-5"><form onSubmit={submit} className="grid min-w-0 gap-4 rounded-xl border bg-card p-4 md:grid-cols-2"><div className="min-w-0 space-y-4"><fieldset disabled={busy || active || reviewBusy} className="min-w-0 space-y-4">
      <FileDropzone name="test-image" accept="image/jpeg,image/png,image/webp,image/bmp" maxBytes={25 * 1024 * 1024} onSelectionChange={(files) => { setFile(files[0] ?? null); setPreview(null); }} label={t("quickImage")} hint={t("quickImageHint")}/>
      {reason && <p id="quick-reason" role="status" className="text-sm text-muted">{t(reason)}</p>}
    </fieldset><div className="space-y-3">
      <div className="flex flex-wrap gap-2"><Button type="submit" aria-describedby={reason ? "quick-reason" : undefined} disabled={busy || reviewBusy || active || !!reason}>{t(busy ? "quickPreparing" : "quickRun")}</Button>{active && <Button type="button" variant="outline" disabled={busy} onClick={cancel}><I18nText message="uiCancelPrediction"/></Button>}{result?.state === "COMPLETED" && !result.saved && <Button type="button" variant="secondary" disabled={busy || reviewBusy} onClick={save}><I18nText message="uiSaveToResults"/></Button>}{result?.saved && jobId && <Link href={`/results/${jobId}`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium"><I18nText message="uiOpenSavedResult"/></Link>}</div><p role="status" className="text-sm text-muted">{result ? <><StatusBadge status={result.state}/>{result.state === "COMPLETED" && ` · ${result.progress}%`}{result.engineDisconnected && <> · {t("aiEngine")} {t("disconnected")}</>}</> : !error && status && <>{t(status)}{status === "quickUploading" && uploadPercent !== null && ` · ${uploadPercent}%`}</>}</p>{visibleError && <div role="alert" className="text-sm text-red-600">{t(visibleError.key)}{visibleError.detail && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{visibleError.detail}</p></details>}</div>}{result?.error && <div role="alert" className="text-sm text-red-600"><p>{t("quickEngineResultError")}</p><p>{t(jobErrorMessageKey(result.error) ?? "engineUpstreamFailure")}</p></div>}</div></div><div className="grid min-h-64 place-items-center rounded-lg border bg-slate-100 dark:bg-slate-950">{preview ? <Image unoptimized src={preview} alt={t("quickSelectedImage")} width={900} height={600} className="max-h-[520px] w-auto max-w-full object-contain"/> : <p className="p-6 text-sm text-muted"><I18nText message="uiSelectOneImageToPreviewItHere"/></p>}</div></form>
    {result?.state === "COMPLETED" && <hr className="section-divider"/>}{result?.state === "COMPLETED" && <p className="flex flex-wrap items-center gap-2 text-sm font-medium"><bdi>{outputLabel}</bdi> · {t(result.saved ? "quickSaved" : "unsavedReview")}</p>}
    {result?.state === "COMPLETED" && result.predictions && jobId && <ResultViewer key={`${jobId}:${result.saved}`} jobId={jobId} predictions={result.predictions} imageInfo={result.imageInfo} classColors={result.classColors} knowledge={result.knowledge} temporary={!result.saved} saving={busy} onSave={save} onBusy={setReviewBusy} saveError={visibleError ? t(visibleError.key) : undefined} onLinkChange={(change) => setManualLinks((current) => [...current.filter((item) => item.imageId !== change.imageId || item.detectionIndex !== change.detectionIndex), change])}/>}
  </div>;
}
