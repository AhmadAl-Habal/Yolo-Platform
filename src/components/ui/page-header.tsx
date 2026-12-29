"use client";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/language-provider";
import type { MessageKey } from "@/lib/i18n";

export function PageHeader({ section, title, description, action, sectionKey, titleKey, descriptionKey }: { section: string; title: string; description?: string; action?: ReactNode; sectionKey?: MessageKey; titleKey?: MessageKey; descriptionKey?: MessageKey }) {
  const { t } = useLanguage();
  return <header className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0">{sectionKey !== titleKey || !titleKey ? <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">{sectionKey ? t(sectionKey) : section}</p> : null}<h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{titleKey ? t(titleKey) : <bdi dir="auto">{title}</bdi>}</h1>{description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{descriptionKey ? t(descriptionKey) : description}</p>}</div>{action && <div className="flex max-w-full flex-wrap items-center gap-2">{action}</div>}</header>;
}
