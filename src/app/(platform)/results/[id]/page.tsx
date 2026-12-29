import { QuickTestLink } from "@/components/quick-test-link";
import { readyModelProjects } from "@/server/models/quick-test";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ResultViewer } from "@/components/result-viewer";
import { db } from "@/server/db/client";
import { classColorsByName } from "@/lib/class-colors";
import { I18nText, I18nDate, I18nJobName, I18nModelName } from "@/components/language-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import { isTemporaryQuickTest } from "@/server/quick-test";
import { knowledgeForPredictions, modelClassColors } from "@/server/knowledge/linking";

type Predictions = Parameters<typeof ResultViewer>[0]["predictions"];

export default async function ResultDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await db.job.findUnique({ where: { id }, include: { project: true } });
  if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED" || isTemporaryQuickTest(job.configurationJson)) notFound();

  let refs: { predictions?: Predictions } = {};
  try { refs = JSON.parse(job.artifactRefsJson ?? "{}"); } catch { /* unavailable */ }
  let config: { modelId?: string } = {};
  try { const value: unknown = JSON.parse(job.configurationJson); if (value && typeof value === "object" && !Array.isArray(value)) config = value as { modelId?: string }; } catch { /* Historical configuration unavailable. */ }
  const model = config.modelId ? await db.modelRecord.findFirst({ where: { id: config.modelId, projectId:job.projectId } }) : null;
  const ready = model && (await readyModelProjects([model.id])).get(model.id)===job.projectId;
  const classes = await db.objectClass.findMany({ where: { projectId: job.projectId } });
  const knowledge = config.modelId && refs.predictions ? await knowledgeForPredictions(job.projectId, config.modelId, refs.predictions, job.id) : null;
  const colors = { ...classColorsByName(classes), ...(config.modelId ? await modelClassColors(job.projectId, config.modelId) : {}) };
  const imageIds = refs.predictions?.images.flatMap((image) => image.imageId ? [image.imageId] : []) ?? [];
  const images = await db.libraryImage.findMany({ where: { projectId: job.projectId, id: { in: imageIds } }, include: { source: true, batch: true } });
  const imageInfo = Object.fromEntries(images.map((image) => [image.id, { fileName: image.fileName, source: image.source?.name, batch: image.batch?.name }]));

  return <div className="space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><header><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400"><Link className="text-accent hover:underline" href={`/results?projectId=${encodeURIComponent(job.projectId)}`}><I18nText message="allSavedResults"/></Link></p><h1 className="mt-1 text-2xl font-semibold tracking-tight"><I18nJobName name={job.name} type={job.type} createdAt={job.createdAt}/></h1><p className="mt-1 text-sm text-muted"><bdi dir="auto">{job.project.name}</bdi> · {model ? <I18nModelName model={{ name: model.name, architecture: model.architecture, createdAt: model.createdAt }}/> : <I18nText message="unavailable"/>} · {model?.architecture ?? <I18nText message="evaluationArchitectureUnavailable"/>}</p></header><div className="flex flex-wrap items-center gap-3"><StatusBadge status={job.state}/>{model && ready && <QuickTestLink modelId={model.id} projectId={job.projectId}/>}</div></div><p className="text-sm text-muted"><I18nText message="historyCreated"/> <I18nDate value={job.createdAt}/> · <I18nText message="historyStarted"/> <I18nDate value={job.startedAt}/> · <I18nText message="historyFinished"/> <I18nDate value={job.finishedAt}/></p><hr className="section-divider"/>{job.state === "COMPLETED" && refs.predictions?.images ? <ResultViewer key={id} jobId={id} predictions={refs.predictions} knowledge={knowledge} imageInfo={imageInfo} classColors={colors}/> : <p className="rounded-xl border bg-card p-5 text-sm text-muted"><I18nText message="resultUnavailable"/></p>}</div>;
}
