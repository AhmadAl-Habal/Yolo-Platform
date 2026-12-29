"use client";
import { I18nText, useLanguage } from "@/components/language-provider";


import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatCount } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function ClassColorEditor({ item }: { item: { id: string; name: string; stableKey?: string; project: string; color: string; label?: string | null; description?: string | null; versionCount?: number; annotationCount?: number; detectionCount?: number; modelCount?: number } }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [color, setColor] = useState(item.color);
  const [label, setLabel] = useState(item.label ?? ""), [description, setDescription] = useState(item.description ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  async function save() {
    if (busy) return;
    setBusy(true); setMessage(""); setSaved(false);
    try {
      const response = await fetch(`/api/classes/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ color, label: label.trim() || null, description: description.trim() || null }) });
      const body = await response.json();
      if (!response.ok) { setMessage("failed"); return; }
      setColor(body.color); setSaved(true); setMessage(""); router.refresh();
    } catch { setMessage("failed"); }
    finally { setBusy(false); }
  }
  return <div className="rounded-xl border bg-card p-3"><div className="flex flex-wrap items-center gap-3"><span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border border-foreground/30" style={{ backgroundColor: color }}/><div className="min-w-0 flex-1"><p className="text-sm font-semibold"><bdi>{item.name}</bdi></p><p className="text-xs text-muted">{item.project} · {formatCount(item.versionCount ?? 0, locale)} {t("classVersions")} · {formatCount(item.annotationCount ?? 0, locale)} {t("labelAnnotations")} · {formatCount(item.detectionCount ?? 0, locale)} {t("classSavedDetections")} · {formatCount(item.modelCount ?? 0, locale)} {t("modelModelsCount")}</p></div><label className="flex items-center gap-2 text-xs text-muted"><I18nText message="classColor"/><input aria-label={`${t("classColorFor")} ${item.name}`} type="color" value={color} onChange={(event) => { setColor(event.target.value); setMessage(""); setSaved(false); }} className="h-9 w-11 cursor-pointer rounded border bg-background p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"/></label></div><div className="mt-3 grid gap-2 sm:grid-cols-2"><label className="text-xs text-muted"><I18nText message="classDisplayLabel"/><input value={label} onChange={(event) => { setLabel(event.target.value); setSaved(false); }} maxLength={100} placeholder={item.name} className="mt-1 w-full rounded-md border bg-background p-2 text-sm"/></label><label className="text-xs text-muted"><I18nText message="datasetDescription"/><input value={description} onChange={(event) => { setDescription(event.target.value); setSaved(false); }} maxLength={1000} className="mt-1 w-full rounded-md border bg-background p-2 text-sm"/></label></div><div className="mt-3 flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={busy} onClick={save}>{t(busy ? "classSaving" : "classSavePresentation")}</Button><span className="text-xs text-muted"><I18nText message="classYoloUnchanged"/></span></div>{saved && <p role="status" className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">{t("classPresentationSaved")}</p>}{message && <div role="alert" className="mt-2 text-xs text-red-600"><p>{t("classSaveFailed")}</p></div>}<details className="mt-2 text-xs text-muted"><summary className="cursor-pointer"><I18nText message="classStableIdentifier"/></summary><code>{item.stableKey}</code></details></div>;
}
