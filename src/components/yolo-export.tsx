"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileArchive } from "lucide-react";
import { exportCounts } from "@/lib/yolo-export";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "./language-provider";
import { Button } from "./ui/button";

const errors: Record<string, MessageKey> = {
  SOURCE_UNAVAILABLE: "exportMissing", INVALID_LABELS: "exportInvalid",
  EXPORT_TOO_LARGE: "exportLarge", RESULT_UNAVAILABLE: "resultUnavailable",
};

export function YoloExport({jobId, count}: {jobId:string; count:number | null}) {
  const {t, locale} = useLanguage();
  const [open,setOpen] = useState(false);
  const [test,setTest] = useState(false);
  const [message,setMessage] = useState<MessageKey | null>(null);
  const [actual,setActual] = useState<ReturnType<typeof exportCounts> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const title = useId();
  const counts = actual ?? (count ? exportCounts(count,test) : null);
  const busy = message === "exportPrepare";
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{ if(open) dialog.current?.showModal(); },[open]);

  async function download() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setMessage("exportPrepare");
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/yolo?test=${Number(test)}`, {
        signal:controller.signal, cache:"no-store",
      });
      if (!response.ok) {
        const body = await response.json();
        setMessage(response.status === 401 ? "signIn" : errors[body.code] ?? "exportFailed");
        return;
      }
      const archive = await response.blob();
      if (controller.signal.aborted) return;
      if (archive.type !== "application/zip" || !archive.size) throw new Error();
      setActual(JSON.parse(response.headers.get("X-Yolo-Counts") ?? "null"));
      const link = document.createElement("a");
      link.href = URL.createObjectURL(archive);
      link.download = "prediction-labels.zip";
      try { link.click(); } finally { setTimeout(()=>URL.revokeObjectURL(link.href),30000); }
      setMessage("exportSent");
    } catch {
      if (!controller.signal.aborted) setMessage("exportFailed");
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return <>
    <Button type="button" variant="outline" aria-haspopup="dialog" onClick={()=>{
      setMessage(null); setActual(null); setOpen(true);
    }}><FileArchive size={16} aria-hidden/>{t("exportYolo")}</Button>
    {open && <dialog ref={dialog} aria-labelledby={title} className="m-auto max-h-[90dvh] w-[min(94vw,30rem)] space-y-4 overflow-y-auto rounded-xl bg-card p-5 text-start text-sm leading-6 text-foreground shadow-xl"
      onClose={()=>{request.current?.abort(); request.current=null; setOpen(false);}}>
      <h2 className="text-base font-semibold" id={title}>{t("exportYolo")}</h2>
      <p>{t("exportPseudo")}</p>
      <p className="text-muted">{t("exportBackground")}</p>
      {count === 1 ? <p className="rounded-md bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t("exportSingle")}</p> : <>
        <p className="text-muted">{t("exportSplit")}</p>
        {count && count >= 3 ? <label className="flex items-center gap-2"><input type="checkbox" disabled={busy} checked={test}
          onChange={event=>{setActual(null);setMessage(null);setTest(event.target.checked);}}/>{t("exportTest")}</label> : null}
        {counts && <p className="flex flex-wrap gap-3 rounded-md bg-background p-3 font-medium" aria-live="polite">
          <span>{t("datasetSplitTrain")} · {formatCount(counts.train,locale)}</span>
          <span>{t("datasetSplitValidation")} · {formatCount(counts.valid,locale)}</span>
          {counts.test > 0 && <span>{t("uiHeldOutTest")} · {formatCount(counts.test,locale)}</span>}
        </p>}
      </>}
      {busy && <progress className="w-full" aria-label={t("exportPrepare")}/>}
      {message && <p role={busy || message === "exportSent" ? "status" : "alert"}>{t(message)}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" onClick={()=>dialog.current?.close()}>{t(busy ? "cancel" : "closeExport")}</Button>
        <Button type="button" disabled={busy} onClick={download}>{t("exportDownload")}</Button>
      </div>
    </dialog>}
  </>;
}
