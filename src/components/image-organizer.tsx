"use client";
import { useFeature } from "@/components/optional-features";
import { I18nText, useLanguage } from "@/components/language-provider";

import { useState } from "react";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ActionError } from "@/lib/action-error";
import { jobErrorMessageKey } from "@/lib/job-validation-message";

type Item = { id: string; name: string; description: string | null; project: string; archived: boolean; images: number };
function Row({ kind, item }: { kind: "sources" | "batches"; item: Item }) {
  const { t, locale } = useLanguage();
  const [name, setName] = useState(item.name), [description, setDescription] = useState(item.description ?? ""), [error, setError] = useState<MessageKey | null>(null);
  async function patch(data: object) { try { const response = await fetch(`/api/${kind}/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); const body = await response.json(); if (!response.ok) throw new ActionError(jobErrorMessageKey(body.code) ?? "imageSaveFailed"); window.location.reload(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("imageSaveFailed"); } }
  return <div className="rounded-lg border p-3 text-sm"><div className="flex items-center justify-between gap-2"><b>{item.name}</b><span className="text-xs text-muted">{item.project} · {formatCount(item.images, locale)} {t("labelImages")} · {t(item.archived ? "archived" : "active")}</span></div><div className="mt-2 grid gap-2 sm:grid-cols-2"><label><I18nText message="uiName"/><input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-md border bg-background p-2"/></label><label><I18nText message="uiDescription"/><input value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-md border bg-background p-2"/></label></div><div className="mt-2 flex gap-2"><Button variant="outline" onClick={() => patch({ name: name.trim(), description: description.trim() || null }).catch((reason) => setError(reason instanceof ActionError ? reason.messageKey : "imageSaveFailed"))}><I18nText message="uiSave"/></Button><ConfirmAction label={t(item.archived ? "modelRestore" : "modelArchive")} title={`${t(item.archived ? "modelRestore" : "modelArchive")} ${item.name}?`} description={t("imageAssociatedRemain")} onConfirm={() => patch({ archived: !item.archived })}/></div>{error && <div role="alert" className="mt-2 text-red-600">{t(error)}</div>}</div>;
}
export function ImageOrganizer({ sources, batches }: { sources: Item[]; batches: Item[] }) {
  const { t } = useLanguage();
  const showSources = useFeature("sources");
  const [open, setOpen] = useState(false);
  return <section className="rounded-xl border bg-card p-4"><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="font-semibold">{t(showSources ? "imageSourcesBatches" : "uiBatches")} · {t(open ? "imageHide" : "imageManage")}</button>{open && <div className={showSources ? "mt-4 grid gap-4 lg:grid-cols-2" : "mt-4"}>{showSources && <div><h3 className="mb-2 text-sm font-semibold"><I18nText message="uiSources"/></h3><div className="space-y-2">{sources.map((item) => <Row key={item.id} kind="sources" item={item}/>)}</div>{!sources.length && <p className="text-sm text-muted"><I18nText message="uiNoSourcesYet"/></p>}</div>}<div><h3 className="mb-2 text-sm font-semibold"><I18nText message="uiBatches"/></h3><div className="space-y-2">{batches.map((item) => <Row key={item.id} kind="batches" item={item}/>)}</div>{!batches.length && <p className="text-sm text-muted"><I18nText message="uiNoBatchesYet"/></p>}</div></div>}</section>;
}
