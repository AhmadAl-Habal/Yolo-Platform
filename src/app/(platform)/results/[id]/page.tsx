import { notFound } from "next/navigation";
import { ResultViewer } from "@/components/result-viewer";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { formatUtcDate, modelDisplayName } from "@/lib/model-presentation";
import { classColorsByName } from "@/lib/class-colors";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

type Predictions = Parameters<typeof ResultViewer>[0]["predictions"];

export default async function ResultDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await db.job.findUnique({ where: { id }, include: { project: true } });
  if (!job || job.type !== "ANALYSIS") notFound();

  let refs: { predictions?: Predictions } = {};
  try { refs = JSON.parse(job.artifactRefsJson ?? "{}"); } catch { /* unavailable */ }
  const config = JSON.parse(job.configurationJson) as { modelId?: string };
  const model = config.modelId ? await db.modelRecord.findUnique({ where: { id: config.modelId } }) : null;
  const classes = await db.objectClass.findMany({ where: { projectId: job.projectId }, include: { records: true } });
  const knowledge = Object.fromEntries(classes.filter((item) => item.records.length).map((item) => [item.displayName, item.records[0].valuesJson]));
  const imageIds = refs.predictions?.images.flatMap((image) => image.imageId ? [image.imageId] : []) ?? [];
  const images = await db.libraryImage.findMany({ where: { projectId: job.projectId, id: { in: imageIds } }, include: { source: true, batch: true } });
  const imageInfo = Object.fromEntries(images.map((image) => [image.id, { fileName: image.fileName, source: image.source?.name, batch: image.batch?.name }]));

  return <div className="space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><PageHeader section="Inference Studio" title={jobDisplayName(job)} description={`${job.project.name} · ${model ? modelDisplayName(model) : "Model unavailable"} · Created ${formatUtcDate(job.createdAt, true)}`}/><StatusBadge status={job.state}/></div>{job.state === "COMPLETED" && refs.predictions?.images ? <ResultViewer jobId={id} predictions={refs.predictions} knowledge={knowledge} imageInfo={imageInfo} classColors={classColorsByName(classes)}/> : <p className="rounded-xl border bg-card p-5 text-sm text-muted">Results are not available yet. {job.error}</p>}</div>;
}
