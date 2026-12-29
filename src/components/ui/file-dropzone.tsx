"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { FileArchive, FileUp, Image as ImageIcon, X } from "lucide-react";
import { formatCount } from "@/lib/i18n";
import { formatBytes } from "@/lib/model-presentation";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useLanguage } from "@/components/language-provider";

function FilePreview({ file, expanded = false }: { file: File; expanded?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { if (!file.type.startsWith("image/")) return; const next = URL.createObjectURL(file); const timer = window.setTimeout(() => setUrl(next), 0); return () => { window.clearTimeout(timer); URL.revokeObjectURL(next); }; }, [file]);
  return url ? <Image unoptimized src={url} alt={expanded ? file.name : ""} width={expanded ? 1200 : 44} height={expanded ? 900 : 44} className={expanded ? "max-h-[80vh] h-auto w-auto max-w-full object-contain" : "h-11 w-11 rounded object-cover"}/> : file.type.startsWith("image/") ? <ImageIcon size={20} className="text-muted"/> : <FileArchive size={20} className="text-muted"/>;
}

export function accepted(file: Pick<File, "name" | "type">, accept: string) {
  return accept.split(",").map((item) => item.trim().toLowerCase()).some((item) => item.startsWith(".") ? file.name.toLowerCase().endsWith(item) : item.endsWith("/*") ? file.type.toLowerCase().startsWith(item.slice(0, -1)) : file.type.toLowerCase() === item);
}
export function validUpload(file: Pick<File, "name" | "type" | "size">, accept: string, maxBytes?: number) {
  return accepted(file, accept) && file.size > 0 && (maxBytes === undefined || file.size <= maxBytes);
}

export function FileDropzone({ name, label, hint, accept, multiple = false, maxBytes, required = true, onSelectionChange }: { name: string; label: string; hint: string; accept: string; multiple?: boolean; maxBytes?: number; required?: boolean; onSelectionChange?: (files: File[]) => void }) {
  const { t, locale } = useLanguage();
  const id = useId();
  const modal = useRef<HTMLDialogElement>(null);
  const browse = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState<"fileRequired" | "chooseSingleUpload" | { rejected: number; duplicates: number } | null>(null);
  const message = typeof feedback === "string" ? t(feedback) : feedback && [
    feedback.rejected ? `${formatCount(feedback.rejected, locale)} ${t("rejectedFiles")}${maxBytes ? ` (${formatBytes(maxBytes)})` : ""}` : "",
    feedback.duplicates ? `${formatCount(feedback.duplicates, locale)} ${t("duplicateFiles")}` : "",
  ].filter(Boolean).join(" ");
  const [expandedFile, setExpandedFile] = useState<File | null>(null);
  useEffect(() => {
    const dialog = modal.current;
    if (!dialog || !expandedFile) return;
    dialog.showModal();
    return () => dialog.close();
  }, [expandedFile]);
  function update(next: File[]) {
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    if (input.current) input.current.files = transfer.files;
    setFiles(next); onSelectionChange?.(next);
  }
  function add(incoming: File[]) {
    if (input.current?.matches(":disabled")) return;
    if (!multiple && incoming.length > 1) { update(files); setFeedback("chooseSingleUpload"); return; }
    const valid = incoming.filter((file) => validUpload(file, accept, maxBytes));
    const rejected = incoming.length - valid.length;
    const next = multiple ? [...files] : [];
    let duplicates = 0;
    for (const file of multiple ? valid : valid.slice(0, 1)) {
      if (next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) { duplicates++; continue; }
      next.push(file);
    }
    update(valid.length ? next : files);
    setFeedback({ rejected, duplicates });
  }
  return <div className="space-y-2"><p className="text-sm font-medium">{label}</p><div onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { event.preventDefault(); if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); add(Array.from(event.dataTransfer.files)); }} className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${dragging ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "border-border bg-background"}`}><FileUp size={23} className="mx-auto text-blue-600 dark:text-blue-400"/><p className="mt-2 text-sm font-medium">{t(multiple ? "dragFiles" : "dragFile")}</p><p id={id} className="mt-1 text-xs text-muted">{hint}</p><Button type="button" variant="outline" ref={browse} aria-describedby={id} className="mt-3" onClick={() => input.current?.click()}>{t("browseFiles")}</Button><input ref={input} tabIndex={-1} aria-label={label} aria-describedby={id} onInvalid={event => { event.preventDefault(); browse.current?.focus(); setFeedback("fileRequired"); }} name={name} type="file" accept={accept} multiple={multiple} required={required} className="sr-only" onChange={(event) => add(Array.from(event.target.files ?? []))}/></div>
    {message && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{message}</p>}
    {files.length > 0 && <div className="rounded-lg border bg-card p-2"><p className="px-2 py-1 text-xs font-medium text-muted">{formatCount(files.length, locale)} {t("selected")} · {formatBytes(files.reduce((sum, file) => sum + file.size, 0))}</p><ul className="max-h-52 space-y-1 overflow-y-auto">{files.map((file, index) => <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center gap-3 rounded-md p-2 hover:bg-slate-50 dark:hover:bg-slate-800">{file.type.startsWith("image/") ? <button type="button" aria-label={`${t("expandPreview")} ${file.name}`} onClick={() => setExpandedFile(file)} className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-slate-800"><FilePreview file={file}/></button> : <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded bg-slate-100 dark:bg-slate-800"><FilePreview file={file}/></div>}<div className="min-w-0 flex-1"><Tooltip label={`${t("fullFilename")}: ${file.name}`} content={file.name} className="max-w-full text-start text-xs font-medium"><span dir="auto" className="block truncate">{file.name}</span></Tooltip><p className="text-xs text-muted">{formatBytes(file.size)}</p></div><Button type="button" variant="icon" aria-label={`${t("removeFile")} ${file.name}`} onClick={() => { update(files.filter((_, position) => position !== index)); setFeedback(null); }}><X size={15}/></Button></li>)}</ul></div>}
    {expandedFile && <dialog ref={modal} onClose={() => setExpandedFile(null)} aria-label={`${t("expandPreview")} ${expandedFile.name}`} className="m-auto max-h-[94dvh] w-[96vw] max-w-[1300px] rounded-xl bg-card text-foreground backdrop:bg-slate-950/80" onClick={() => setExpandedFile(null)}><div className="max-h-[95vh] w-full max-w-[1300px] overflow-auto rounded-xl bg-card p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-3 flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{expandedFile.name}</p><Button type="button" variant="icon" aria-label={t("closePreview")} onClick={() => setExpandedFile(null)}><X size={18}/></Button></div><div className="flex justify-center"><FilePreview file={expandedFile} expanded/></div></div></dialog>}
  </div>;
}
