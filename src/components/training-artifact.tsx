"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Download, Expand } from "lucide-react";
import { useFeature } from "@/components/optional-features";
import { useLanguage } from "@/components/language-provider";

function OriginalPlot({ url }: { url: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = t("plotTraining");
  function expand() { setExpanded(true); dialog.current?.showModal(); }
  const image = <Image unoptimized src={url} width={1600} height={900} alt={title}
    className="h-auto max-h-[80vh] w-full rounded-lg bg-white object-contain" onError={() => setFailed(true)}/>;
  return <details className="min-w-0 rounded-xl border bg-card p-4" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
    {open && (failed ? <p className="mt-3 text-sm text-muted">{t("plotMissing")}</p> : <>
      <div className="my-3 flex flex-wrap gap-4 text-sm font-medium text-blue-700 dark:text-blue-300">
        <button type="button" className="inline-flex items-center gap-2" onClick={expand}><Expand size={15}/>{t("uiExpand")}</button>
        <a download="results.png" className="inline-flex items-center gap-2" href={url}><Download size={15}/>{t("uiDownload")}</a>
      </div>
      <button type="button" aria-label={t("plotExpand") + " · " + title} className="block w-full" onClick={expand}>{image}</button>
      <dialog ref={dialog} onClose={() => setExpanded(false)} aria-label={title} className="m-auto max-h-[94dvh] w-[96vw] max-w-screen-2xl overflow-auto rounded-xl border bg-card p-4 text-foreground backdrop:bg-slate-950/75">
        <button className="mb-3 text-sm underline" type="button" onClick={() => dialog.current?.close()}>{t("evaluationCloseChart")}</button>
        {expanded && image}
      </dialog>
    </>)}
  </details>;
}

export function TrainingArtifact({ url }: { url?: string | null }) {
  const enabled = useFeature("artifacts");
  return enabled && url ? <OriginalPlot key={url} url={url}/> : null;
}
