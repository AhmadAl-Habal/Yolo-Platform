"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Expand, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useLanguage } from "@/components/language-provider";
import { formatBytes, formatUtcDate } from "@/lib/model-presentation";

export function LibraryImageCard({ image }: { image: { id: string; fileName: string; projectName: string; width: number; height: number; bytes: number; createdAt: string } }) {
  const { t, locale } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { if (!expanded) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [expanded]);
  const source = `/api/images/${image.id}`;
  return <><article className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3"><button type="button" aria-label={`${t("expandPreview")} ${image.fileName}`} onClick={() => setExpanded(true)} className="shrink-0 rounded-md focus-visible:ring-2 focus-visible:ring-blue-500"><Image unoptimized src={source} width={56} height={56} alt="" className="h-14 w-14 rounded-md object-cover"/></button><div className="min-w-0 flex-1"><Tooltip label={`${t("fullFilename")}: ${image.fileName}`} content={image.fileName} className="max-w-full text-start text-sm font-medium"><span className="block truncate">{image.fileName}</span></Tooltip><p className="mt-1 text-xs text-muted">{image.projectName} · {image.width} × {image.height} · {formatBytes(image.bytes)} · {formatUtcDate(image.createdAt, true, locale)}</p></div><Button variant="icon" aria-label={`${t("expandPreview")} ${image.fileName}`} onClick={() => setExpanded(true)}><Expand size={16}/></Button></article>
    {expanded && <div role="dialog" aria-modal="true" aria-label={`${t("expandPreview")} ${image.fileName}`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setExpanded(false)}><div className="max-h-[95vh] w-full max-w-[1300px] overflow-auto rounded-xl bg-card p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-3 flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{image.fileName}</p><Button variant="icon" aria-label={t("closePreview")} onClick={() => setExpanded(false)}><X size={18}/></Button></div><Image unoptimized src={source} width={image.width} height={image.height} alt={image.fileName} className="mx-auto max-h-[80vh] h-auto max-w-full object-contain"/></div></div>}
  </>;
}
