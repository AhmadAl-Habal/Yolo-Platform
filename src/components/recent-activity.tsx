"use client";

import { I18nText, I18nDate, I18nActivity } from "@/components/language-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { useFeature } from "@/components/optional-features";

type Activity = { id: string; action: string; detail: string | null; project: { name: string } | null; createdAt: Date };
export function RecentActivity({ items }: { items: Activity[] }) {
  const sources = useFeature("sources");
  const knowledge = useFeature("knowledge");
  const rows = items.filter(({ action }) => {
    if (action === "catalog.source.created" || action.startsWith("source.")) return sources;
    if (action === "catalog.field.created" || action.startsWith("knowledge.")) return knowledge;
    return true;
  });
  return rows.length ? <ul className="mt-3 divide-y">{rows.map((item) => <li key={item.id} className="py-2 text-sm"><b><I18nActivity action={item.action}/></b>{item.detail ? ` — ${item.detail}` : ""}<span className="block text-xs text-muted">{item.project?.name ?? <I18nText message="system"/>} · <I18nDate value={item.createdAt}/></span></li>)}</ul> : <div className="mt-3"><EmptyState title={<I18nText message="noActivity"/>} description={<I18nText message="noActivityHelp"/>}/></div>;
}
