"use client";
import { useProjectScope, scopedHref, KnowledgeLink } from "./project-context";
import { I18nText, useLanguage } from "@/components/language-provider";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ResultViewer, type ManualLink, type Predictions } from "@/components/result-viewer";
import type { KnowledgeView } from "@/server/knowledge/linking";
import { IdentifierConfigFields, type IdentifierConfig } from "@/components/identifier-config-fields";
import { uploadFormData } from "@/lib/upload";
import type { MessageKey } from "@/lib/i18n";
import { StatusBadge } from "@/components/ui/status-badge";
import { modelDisplayName } from "@/lib/model-presentation";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { ComputeDevice, useComputeDevice } from "@/components/compute-device";

type Model = { id: string; name: string; originalName?: string | null; architecture?: string | null; createdAt?: string; project: string; projectId: string; classes: string[] };
type Result = { id: string; state: string; error?: string | null; engineDisconnected?: boolean; progress: number; saved: boolean; predictions: Predictions | null; knowledge: KnowledgeView | null; imageInfo: Record<string, { fileName: string; source?: string; batch?: string }>; classColors: Record<string, string> };
export function QuickTestModel({ models, initialModelId }: { models: Model[]; initialModelId?: string }) {
  const { t, locale } = useLanguage();
  const [modelId, setModelId] = useState(initialModelId === undefined ? models[0]?.id ?? "" : models.some(item => item.id === initialModelId) ? initialModelId : "");
  const [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState<string | null>(null);
  const hardware = useComputeDevice();
  const { device } = hardware;
  const [ocrBlock, setOcrBlock] = useState<MessageKey | null>(modelId ? "ocrLoading" : null);
  const [identifierConfig, setIdentifierConfig] = useState<IdentifierConfig | null>(null);
  const [jobId, setJobId] = useState<string | null>(null), [result, setResult] = useState<Result | null>(null);
  const [manualLinks, setManualLinks] = useState<ManualLink[]>([]);
  const selected = models.find(model => model.id === modelId);
  useProjectScope(selected?.projectId);
  const [reviewBusy,setReviewBusy] = useState(false);
  const saveLock = useRef(false);
  const submitLock = useRef(false);

  const active = !!jobId && !["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result?.state ?? "");
  const [status, setStatus] = useState<MessageKey | null>(null), [error, setError] = useState<{ key: MessageKey; detail?: string } | null>(null), [busy, setBusy] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  useEffect(() => { if (!file) return; const url = URL.createObjectURL(file); const timer = window.setTimeout(() => setPreview(url), 0); return () => { window.clearTimeout(timer); URL.revokeObjectURL(url); }; }, [file]);
  useEffect(() => { if (!jobId || ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result?.state ?? "")) return;
    let active = true; const poll = async () => { try { const response = await fetch(`/api/quick-tests/${jobId}`, { cache: "no-store" }); const body = await response.json(); if (!response.ok) { if (active) setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" }); return; } if (active) setResult(body); } catch { if (active) setError({ key: "quickFailure" }); } };
    void poll(); const timer = window.setInterval(poll, 1800); return () => { active = false; window.clearInterval(timer); };
  }, [jobId, result?.state]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (submitLock.current || reviewBusy || active || ocrBlock || hardware.state !== "ready") return; if (!file || !modelId || busy) { setError({ key: "quickSelect" }); return; }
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
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ manualLinks }),
      });
      const body = await response.json();
      if (!response.ok || body.saved !== true) {
        setError({ key: jobErrorMessageKey(body.code) ?? "quickFailure" });
        return;
      }
      setStatus("quickSaved");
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
  return <div className="space-y-5"><form onSubmit={submit} className="grid gap-5 rounded-xl border bg-card p-5 lg:grid-cols-[minmax(280px,420px)_minmax(0,1fr)]"><div className="min-w-0 space-y-4"><fieldset disabled={busy || active} className="min-w-0 space-y-4"><label className="block text-sm font-medium"><I18nText message="uiReadyModel"/><select required value={modelId} onChange={(event) => { setIdentifierConfig(null); setOcrBlock(event.target.value ? "ocrLoading" : null); setModelId(event.target.value); window.history.replaceState(null, "", "/quick-test?modelId=" + encodeURIComponent(event.target.value)); }} className="mt-1.5 w-full rounded-md border bg-background p-2"><option value=""><I18nText message="uiSelectAModel"/></option>{models.map((model) => <option key={model.id} value={model.id}>{model.createdAt ? modelDisplayName({ name: model.originalName ?? null, architecture: model.architecture ?? null, createdAt: model.createdAt }, locale) : model.name} · {model.project}</option>)}</select></label>{selected && <div className="flex flex-wrap gap-3 text-sm"><KnowledgeLink projectId={selected.projectId} name={selected.project}/><Link className="underline" href={scopedHref("/analysis-jobs",selected.projectId,modelId)}>{t("prediction")}</Link></div>}{modelId && <p className="rounded-lg border bg-background p-3 text-sm">{t("readyInference")} · {t("supportedClasses")}: <bdi dir="auto">{models.find((item) => item.id === modelId)?.classes.join(", ") || t("unavailable")}</bdi>. {t("outsideClasses")}</p>}<FileDropzone name="test-image" accept="image/jpeg,image/png,image/webp,image/bmp" maxBytes={25 * 1024 * 1024} onSelectionChange={(files) => { setFile(files[0] ?? null); setPreview(null); }} label={t("quickImage")} hint={t("quickImageHint")}/>
      <ComputeDevice hardware={hardware}/>
      <IdentifierConfigFields key={modelId} modelId={modelId} onChange={setIdentifierConfig} onBlock={setOcrBlock}/>
      {ocrBlock && <p role="status" className="text-sm text-muted">{t(ocrBlock)}</p>}
    </fieldset><div className="space-y-3">
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || reviewBusy || active || !file || !modelId || !!ocrBlock || hardware.state !== "ready"}>{t(busy ? "quickPreparing" : "quickRun")}</Button>{active && <Button type="button" variant="outline" disabled={busy} onClick={cancel}><I18nText message="uiCancelPrediction"/></Button>}{result?.state === "COMPLETED" && !result.saved && <Button type="button" variant="secondary" disabled={busy || reviewBusy} onClick={save}><I18nText message="uiSaveToResults"/></Button>}{result?.saved && jobId && <Link href={`/results/${jobId}`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium"><I18nText message="uiOpenSavedResult"/></Link>}</div><p role="status" className="text-sm text-muted">{result ? <><StatusBadge status={result.state}/>{result.state === "COMPLETED" && ` · ${result.progress}%`}{result.saved && <strong className="text-emerald-700 dark:text-emerald-300"> · {t("quickSaved")}</strong>}{result.engineDisconnected && <> · {t("aiEngine")} {t("disconnected")}</>}</> : status && <>{t(status)}{status === "quickUploading" && uploadPercent !== null && ` · ${uploadPercent}%`}</>}</p>{error && <div role="alert" className="text-sm text-red-600">{t(error.key)}{error.detail && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{error.detail}</p></details>}</div>}{result?.error && <div role="alert" className="text-sm text-red-600"><p>{t("quickEngineResultError")}</p><p>{t("engineUpstreamFailure")}</p></div>}</div></div><div className="grid min-h-64 place-items-center rounded-lg border bg-slate-100 dark:bg-slate-950">{preview ? <Image unoptimized src={preview} alt={t("quickSelectedImage")} width={900} height={600} className="max-h-[520px] w-auto max-w-full object-contain"/> : <p className="p-6 text-sm text-muted"><I18nText message="uiSelectOneImageToPreviewItHere"/></p>}</div></form>
    {result?.state === "COMPLETED" && result.predictions && jobId && <ResultViewer key={`${jobId}:${result.saved}`} jobId={jobId} predictions={result.predictions} imageInfo={result.imageInfo} classColors={result.classColors} knowledge={result.knowledge} temporary={!result.saved} saving={busy} onSave={save} onBusy={setReviewBusy} saveError={error ? t(error.key) : undefined} onLinkChange={(change) => setManualLinks((current) => [...current.filter((item) => item.imageId !== change.imageId || item.detectionIndex !== change.detectionIndex), change])}/>}
  </div>;
}
