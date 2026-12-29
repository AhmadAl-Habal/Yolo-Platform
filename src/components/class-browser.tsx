"use client";
import { I18nText, useLanguage } from "@/components/language-provider";

import { useState } from "react";
import { ClassColorEditor } from "@/components/class-color-editor";
import { formatCount } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
type Item = Parameters<typeof ClassColorEditor>[0]["item"] & { projectId: string };
export function ClassBrowser({ items }: { items: Item[] }) {
  const { t, locale } = useLanguage();
  const [query, setQuery] = useState(""), [project, setProject] = useState(""), [page, setPage] = useState(1);
  const projects = [...new Map(items.map((item) => [item.projectId, item.project]))];
  const visible = items.filter((item) => (!project || item.projectId === project) && `${item.name} ${item.label ?? ""} ${item.description ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const pages = Math.max(1, Math.ceil(visible.length / 20));
  return <section className="space-y-3"><h2 className="font-semibold"><I18nText message="classExisting"/></h2><div className="filter-toolbar"><input type="search" aria-label={t("classSearch")} placeholder={t("classSearch")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} className="min-w-40 flex-1 rounded-md border bg-background p-2 text-sm"/><select aria-label={t("classFilterProject")} value={project} onChange={(event) => { setProject(event.target.value); setPage(1); }} className="rounded-md border bg-background p-2 text-sm"><option value=""><I18nText message="classAllProjects"/></option>{projects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div><div className="grid items-start gap-3 2xl:grid-cols-2">{visible.slice((page - 1) * 20, page * 20).map((item) => <ClassColorEditor key={item.id} item={item}/>)}</div>{!visible.length && <p className="rounded-xl border p-5 text-sm text-muted"><I18nText message="classNoMatches"/></p>}<div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{formatCount(visible.length, locale)} {t(visible.length === 1 ? "labelOneClass" : "labelClasses")} · {t("labelPage")} {formatCount(page, locale)} {t("labelOf")} {formatCount(pages, locale)}</span><div className="flex gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}><I18nText message="datasetPrevious"/></Button><Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}><I18nText message="datasetNext"/></Button></div></div></section>;
}
