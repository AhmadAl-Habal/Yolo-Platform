import Link from "next/link";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { formatUtcDate, modelDisplayName } from "@/lib/model-presentation";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";

function referencedModelId(configuration: string): string | null {
  try { const id = JSON.parse(configuration)?.modelId; return typeof id === "string" ? id : null; }
  catch { return null; }
}

export default async function Results() {
  const jobs = await db.job.findMany({ where: { type: "ANALYSIS" }, include: { project: true }, orderBy: { createdAt: "desc" }, take: 100 });
  const ids = jobs.map((job) => referencedModelId(job.configurationJson)).filter((id): id is string => !!id);
  const models = await db.modelRecord.findMany({ where: { id: { in: ids } } });
  const names = new Map(models.map((model) => [model.id, modelDisplayName(model)]));
  return <div className="space-y-5"><PageHeader section="Inference Studio" title="Results" description="Saved image analyses. Counts represent detections across images."/><div className="grid gap-3">{jobs.length ? jobs.map((job) => {
    let count: number | null = null;
    try { const value = JSON.parse(job.artifactRefsJson ?? "{}").predictions?.detectionCount; count = typeof value === "number" ? value : null; } catch { /* Older result is unavailable. */ }
    const modelName = names.get(referencedModelId(job.configurationJson) ?? "") ?? "Model unavailable";
    return <Link key={job.id} href={`/results/${job.id}`} className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-blue-500"><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold">{jobDisplayName(job)}</h2><StatusBadge status={job.state}/></div><p className="mt-1 text-sm text-muted">{job.project.name} · {modelName}</p><p className="mt-2 text-xs text-muted">Created {formatUtcDate(job.createdAt, true)} · {count === null ? "Results unavailable" : `${count} detections`}</p></Link>;
  }) : <EmptyState title="No saved analyses" description="Run an analysis job to see saved predictions and annotated images here."/>}</div></div>;
}
