import Link from "next/link";
import { Database, FolderKanban, Image, Radio, Tags } from "lucide-react";
import { aiEngine } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { initializeStorage } from "@/server/storage/service";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { I18nText, I18nCount, I18nDate, I18nActivity } from "@/components/language-provider";

export default async function Dashboard() {
  const [projects, datasets, classes, models, images, activity, ready, engine] = await Promise.all([
    db.project.count(), db.datasetVersion.count(), db.objectClass.count(), db.modelRecord.count(), db.libraryImage.count(),
    db.activity.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { project: true } }),
    initializeStorage().then(() => true).catch(() => false), aiEngine.health(),
  ]);
  const cards = [["projects", projects, FolderKanban, "/projects"], ["datasetVersions", datasets, Database, "/datasets"], ["classes", classes, Tags, "/classes"], ["registeredModels", models, Radio, "/models"], ["uploadedImages", images, Image, "/images"]] as const;
  return <div className="space-y-6"><PageHeader section="Overview" title="Platform dashboard" sectionKey="overview" titleKey="platformDashboard" descriptionKey="dashboardDesc" description="Local workspace, saved activity, and live AI engine status."/><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([label, count, Icon, href]) => <Link href={href} key={label} className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500"><Icon size={18} className="text-blue-600"/><p className="mt-4 text-2xl font-semibold tabular-nums"><I18nCount value={count}/></p><p className="text-sm text-muted"><I18nText message={label}/></p></Link>)}</section><section className="grid gap-5 lg:grid-cols-2"><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="systemStatus"/></h2><dl className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between gap-2"><dt><I18nText message="sqliteDatabase"/></dt><dd><StatusBadge status="Connected"/></dd></div><div className="flex items-center justify-between gap-2"><dt><I18nText message="localStorage"/></dt><dd><StatusBadge status={ready ? "Connected" : "Unavailable"}/></dd></div><div className="flex items-center justify-between gap-2"><dt><I18nText message="aiEngine"/></dt><dd className="text-end"><StatusBadge status={engine.status === "ready" ? "Connected" : "Disconnected"}/>{engine.status === "ready" && <p className="mt-1 text-xs text-muted"><I18nText message="version"/> {engine.version}</p>}</dd></div></dl><Link href="/system-status" className="mt-4 inline-block text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"><I18nText message="viewSystemStatus"/> →</Link></div><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="recentActivity"/></h2>{activity.length ? <ul className="mt-3 divide-y">{activity.map((item) => <li key={item.id} className="py-2 text-sm"><b><I18nActivity action={item.action}/></b>{item.detail ? ` — ${item.detail}` : ""}<span className="block text-xs text-muted">{item.project?.name ?? <I18nText message="system"/>} · <I18nDate value={item.createdAt}/></span></li>)}</ul> : <div className="mt-3"><EmptyState title={<I18nText message="noActivity"/>} description={<I18nText message="noActivityHelp"/>}/></div>}</div></section></div>;
}
