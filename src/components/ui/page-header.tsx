import type { ReactNode } from "react";

export function PageHeader({ section, title, description, action }: { section: string; title: string; description?: string; action?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">{section}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{title}</h1>{description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>}</div>{action && <div className="flex flex-wrap items-center gap-2">{action}</div>}</header>;
}
