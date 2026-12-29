import { RecentActivity } from "@/components/recent-activity";
import Link from "next/link";
import { Database, FolderKanban, Image, Radio, Tags } from "lucide-react";
import { aiEngine } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { initializeStorage } from "@/server/storage/service";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { I18nText, I18nCount } from "@/components/language-provider";

export default async function Dashboard() {
  const [projects, datasets, classes, models, images, activity, ready, engine] = await Promise.all([
    db.project.count(), db.datasetVersion.count(), db.objectClass.count(), db.modelRecord.count(), db.libraryImage.count(),
    db.activity.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { project: true } }),
    initializeStorage().then(() => true).catch(() => false), aiEngine.health(),
  ]);
  const cards = [["projects", projects, FolderKanban, "/projects"], ["datasetVersions", datasets, Database, "/datasets"], ["classes", classes, Tags, "/classes"], ["registeredModels", models, Radio, "/models"], ["uploadedImages", images, Image, "/images"]] as const;
  return <div className="space-y-6"><PageHeader section="Overview" title="Platform dashboard" sectionKey="overview" titleKey="platformDashboard" descriptionKey="dashboardDesc" description="Local workspace, saved activity, and live AI engine status." action={<>
    <Link href="/projects" className="rounded-lg border bg-card px-3 py-2 text-sm font-semibold hover:border-accent"><I18nText message="projectCreate"/></Link>
    {projects > 0 && <Link href={models ? "/analysis-jobs" : "/datasets"} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"><I18nText message={models ? "startPrediction" : "overviewImport"}/></Link>}
  </>}/><section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{cards.map(([label, count, Icon, href]) => <Link href={href} key={label} className="navigation-link rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500"><Icon size={18} className="text-blue-600"/><p className="mt-4 text-2xl font-semibold tabular-nums"><I18nCount value={count}/></p><p className="text-sm text-muted"><I18nText message={label}/></p></Link>)}</section><section className="grid gap-5 lg:grid-cols-2"><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="systemStatus"/></h2><dl className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between gap-2"><dt><I18nText message="sqliteDatabase"/></dt><dd><StatusBadge status="Connected"/></dd></div><div className="flex items-center justify-between gap-2"><dt><I18nText message="localStorage"/></dt><dd><StatusBadge status={ready ? "Connected" : "Unavailable"}/></dd></div><div className="flex items-center justify-between gap-2"><dt><I18nText message="aiEngine"/></dt><dd className="text-end"><StatusBadge status={engine.status === "ready" ? "Connected" : "Disconnected"}/>{engine.status === "ready" && <p className="mt-1 text-xs text-muted"><I18nText message="version"/> {engine.version}</p>}</dd></div></dl><Link href="/system-status" className="mt-4 inline-block text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"><I18nText message="viewSystemStatus"/><span aria-hidden className="ms-2 inline-block rtl:rotate-180">→</span></Link></div><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="recentActivity"/></h2><RecentActivity items={activity.map(({id,action,detail,project,createdAt}) => ({id,action,detail,project: project && { name: project.name },createdAt}))}/></div></section></div>;
}
