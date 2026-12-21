import { Database, FolderKanban, Image, Radio, Tags } from "lucide-react";
import { aiEngine } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { initializeStorage } from "@/server/storage/service";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUtcDate } from "@/lib/model-presentation";

export default async function Dashboard() {
  const [projects, datasets, classes, models, images, activity, ready, engine] = await Promise.all([
    db.project.count(), db.datasetVersion.count(), db.objectClass.count(), db.modelRecord.count(), db.libraryImage.count(),
    db.activity.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { project: true } }),
    initializeStorage().then(() => true).catch(() => false), aiEngine.health(),
  ]);
  const cards = [["Projects", projects, FolderKanban], ["Dataset versions", datasets, Database], ["Classes", classes, Tags], ["Registered models", models, Radio], ["Uploaded images", images, Image]] as const;
  return <div className="space-y-6"><PageHeader section="Overview" title="Platform dashboard" description="Local workspace, saved activity, and live AI engine status."/><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([label, count, Icon]) => <div key={label} className="rounded-xl border bg-card p-4 shadow-sm"><Icon size={18} className="text-blue-600"/><p className="mt-4 text-2xl font-semibold tabular-nums">{count}</p><p className="text-sm text-muted">{label}</p></div>)}</section><section className="grid gap-5 lg:grid-cols-2"><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold">System status</h2><dl className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between gap-2"><dt>SQLite database</dt><dd><StatusBadge status="Connected"/></dd></div><div className="flex items-center justify-between gap-2"><dt>Local storage</dt><dd><StatusBadge status={ready ? "Connected" : "Unavailable"}/></dd></div><div className="flex items-center justify-between gap-2"><dt>AI engine</dt><dd className="text-right"><StatusBadge status={engine.status === "ready" ? "Connected" : "Disconnected"}/>{engine.status === "ready" && <p className="mt-1 text-xs text-muted">Version {engine.version}</p>}</dd></div></dl></div><div className="rounded-xl border bg-card p-5"><h2 className="font-semibold">Recent activity</h2>{activity.length ? <ul className="mt-3 divide-y">{activity.map((item) => <li key={item.id} className="py-2 text-sm"><b>{item.action.replaceAll(".", " ")}</b>{item.detail ? ` — ${item.detail}` : ""}<span className="block text-xs text-muted">{item.project?.name ?? "System"} · {formatUtcDate(item.createdAt, true)}</span></li>)}</ul> : <div className="mt-3"><EmptyState title="No activity yet" description="Actions taken in the workspace will appear here."/></div>}</div></section></div>;
}
