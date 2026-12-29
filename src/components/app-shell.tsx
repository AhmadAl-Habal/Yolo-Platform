"use client";
import { useFeature, useKnowledgeEnabled } from "@/components/optional-features";
import { useState } from "react";
import { scopedHref, ProjectScope } from "./project-context";

import { Boxes, Database, Files, FolderKanban, Gauge, Image, Library, Menu, PanelLeft, Settings, ShieldCheck, Tags, Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";
import { isNavigationActive } from "@/lib/navigation";
import { LanguageSwitcher, useLanguage } from "@/components/language-provider";

const groups = [
  { label: "overview", items: [["dashboard", "/dashboard", Gauge], ["projects", "/projects", FolderKanban]] },
  { label: "training", items: [["datasets", "/datasets", Database], ["classes", "/classes", Tags], ["trainingJobs", "/training-jobs", Workflow], ["models", "/models", Boxes], ["evaluation", "/evaluation", Gauge]] },
  { label: "inference", items: [["sources", "/image-sources", Library], ["images", "/images", Image], ["prediction", "/analysis-jobs", Workflow], ["results", "/results", Files], ["knowledge", "/knowledge-base", Library]] },
  { label: "system", items: [["settings", "/settings", Settings], ["status", "/system-status", ShieldCheck]] },
] as const;

export function AppShell({ children, userName }: { children: React.ReactNode; userName: string }) {
  const pathname = usePathname();
  const knowledge = useKnowledgeEnabled();
  const sources = useFeature("sources");
  const navigation = groups.map(group => ({
    ...group, items: group.items.filter(([key]) => (key !== "knowledge" || knowledge) && (key !== "sources" || sources)),
  })).filter(group => group.items.length > 0);
  const { t } = useLanguage();
  const [active, setActive] = useState("");
  const scope = pathname.startsWith("/projects/") ? pathname.split("/")[2] : active;
  return <ProjectScope.Provider value={setActive}><div className="min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
    <a href="#workspace" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">{t("skipToWorkspace")}</a>
    <aside className="hidden border-e bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col"><div className="flex h-16 items-center gap-2 border-b px-5 font-semibold"><span className="grid h-7 w-7 place-items-center rounded bg-blue-600 text-white"><PanelLeft size={16} /></span>LocalVision AI</div><nav className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">{navigation.map((group) => <section key={group.label}><p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{t(group.label)}</p><div className="space-y-0.5">{group.items.map(([label, href, Icon]) => <Link key={href} href={scopedHref(href, scope)} aria-current={isNavigationActive(pathname, href) ? "page" : undefined} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800", isNavigationActive(pathname, href) && "bg-blue-50 font-semibold text-blue-800 ring-1 ring-inset ring-blue-200 dark:bg-blue-950/70 dark:text-blue-200 dark:ring-blue-800")}><Icon size={16} />{t(label)}</Link>)}</div></section>)}</nav><div className="border-t p-3"><p className="mb-2 truncate px-2 text-xs text-muted">{userName}</p><SignOutButton /></div></aside>
    <main className="min-w-0"><header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-card px-3 sm:px-5"><div className="flex min-w-0 items-center gap-2"><details className="relative lg:hidden" onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }} onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}><summary aria-label={t("openNavigation")} className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-md border focus-visible:ring-2 focus-visible:ring-blue-500"><Menu size={18}/></summary><nav className="absolute start-0 top-11 z-40 max-h-[75vh] w-64 max-w-[calc(100vw-2.5rem)] overflow-y-auto rounded-xl border bg-card p-3 shadow-xl">{navigation.map((group) => <section key={group.label} className="mb-3"><p className="px-2 text-[11px] font-semibold uppercase text-muted">{t(group.label)}</p>{group.items.map(([label, href, Icon]) => <Link key={href} href={scopedHref(href, scope)} aria-current={isNavigationActive(pathname, href) ? "page" : undefined} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", isNavigationActive(pathname, href) && "bg-blue-50 font-semibold text-blue-800 ring-1 ring-inset ring-blue-200 dark:bg-blue-950/70 dark:text-blue-200 dark:ring-blue-800")}><Icon size={16}/>{t(label)}</Link>)}</section>)}<div className="border-t pt-2"><p className="truncate px-2 text-xs text-muted">{userName}</p><SignOutButton/></div></nav></details><div><p className="truncate text-sm font-semibold lg:hidden">LocalVision AI</p><p className="hidden text-sm text-muted lg:block">{t("tagline")}</p></div></div><div className="flex items-center gap-2"><LanguageSwitcher/><ThemeToggle /></div></header><div id="workspace" tabIndex={-1} className="mx-auto max-w-[1440px] p-3 outline-none sm:p-5 xl:p-7">{children}</div></main>
  </div></ProjectScope.Provider>;
}
