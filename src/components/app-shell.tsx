"use client";

import { Boxes, Database, Files, FolderKanban, Gauge, Image, Library, Menu, PanelLeft, Settings, ShieldCheck, Tags, Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";

const groups = [
  { label: "Overview", items: [["Dashboard", "/dashboard", Gauge], ["Projects", "/projects", FolderKanban]] },
  { label: "Training Studio", items: [["Datasets", "/datasets", Database], ["Classes", "/classes", Tags], ["Training Jobs", "/training-jobs", Workflow], ["Model Registry", "/models", Boxes], ["Evaluation", "/evaluation", Gauge]] },
  { label: "Inference Studio", items: [["Image Sources", "/image-sources", Library], ["Image Library", "/images", Image], ["Analysis Jobs", "/analysis-jobs", Workflow], ["Results", "/results", Files], ["Knowledge Base", "/knowledge-base", Library]] },
  { label: "System", items: [["Settings", "/settings", Settings], ["System Status", "/system-status", ShieldCheck]] },
] as const;

export function AppShell({ children, userName }: { children: React.ReactNode; userName: string }) {
  const pathname = usePathname();
  return <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
    <aside className="hidden border-r bg-card lg:flex lg:flex-col"><div className="flex h-16 items-center gap-2 border-b px-5 font-semibold"><span className="grid h-7 w-7 place-items-center rounded bg-blue-600 text-white"><PanelLeft size={16} /></span>LocalVision AI</div><nav className="flex-1 space-y-5 overflow-y-auto p-3">{groups.map((group) => <section key={group.label}><p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.label}</p><div className="space-y-0.5">{group.items.map(([label, href, Icon]) => <Link key={href} href={href} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800", pathname === href && "bg-slate-100 text-foreground dark:bg-slate-800")}><Icon size={16} />{label}</Link>)}</div></section>)}</nav><div className="border-t p-3"><p className="mb-2 truncate px-2 text-xs text-muted">{userName}</p><SignOutButton /></div></aside>
    <main className="min-w-0"><header className="flex h-16 items-center justify-between gap-3 border-b bg-card px-5"><div className="flex items-center gap-3"><details className="relative lg:hidden"><summary aria-label="Open navigation" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-md border focus-visible:ring-2 focus-visible:ring-blue-500"><Menu size={18}/></summary><nav className="absolute left-0 top-11 z-40 max-h-[75vh] w-64 overflow-y-auto rounded-xl border bg-card p-3 shadow-xl">{groups.map((group) => <section key={group.label} className="mb-3"><p className="px-2 text-[11px] font-semibold uppercase text-muted">{group.label}</p>{group.items.map(([label, href, Icon]) => <Link key={href} href={href} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", pathname === href && "bg-slate-100 font-semibold dark:bg-slate-800")}><Icon size={16}/>{label}</Link>)}</section>)}<div className="border-t pt-2"><p className="truncate px-2 text-xs text-muted">{userName}</p><SignOutButton/></div></nav></details><div><p className="text-sm font-medium lg:hidden">LocalVision AI</p><p className="hidden text-sm text-muted lg:block">Local-first object detection platform</p></div></div><ThemeToggle /></header><div className="mx-auto max-w-7xl p-5 md:p-8">{children}</div></main>
  </div>;
}
