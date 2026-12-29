import { readyModelProjects } from "@/server/models/quick-test";
import { I18nText } from "@/components/language-provider";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";
import { modelDisplayName } from "@/lib/model-presentation";
import { PageHeader } from "@/components/ui/page-header";
import { ResultsList } from "@/components/results-list";
import { isTemporaryQuickTest } from "@/server/quick-test";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";

function record(value: string | null): Record<string, unknown> { try { const parsed = JSON.parse(value ?? "{}"); return parsed && typeof parsed === "object" ? parsed : {}; } catch { return {}; } }
export default async function Results({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const { projectId } = await searchParams;
  const jobs = (await db.job.findMany({ where: { type: "ANALYSIS", state: "COMPLETED" }, include: { project: true }, orderBy: { createdAt: "desc" } })).filter((job) => !isTemporaryQuickTest(job.configurationJson));
  const configs = jobs.map((job) => record(job.configurationJson));
  const models = await db.modelRecord.findMany({ where: { id: { in: configs.map((config) => String(config.modelId ?? "")).filter(Boolean) } } });
  const ready = await readyModelProjects(models.map(m=>m.id));
  const modelMetadata = new Map(models.map((model) => [model.id, { name: model.name, architecture: model.architecture, createdAt: model.createdAt.toISOString() }]));
  const names = new Map(models.map((model) => [model.id, modelDisplayName(model)]));
  const items = jobs.map((job, index) => { const refs = record(job.artifactRefsJson), predictions = refs.predictions && typeof refs.predictions === "object" ? refs.predictions as Record<string, unknown> : {}, images = Array.isArray(predictions.images) ? predictions.images as Array<Record<string, unknown>> : []; const modelId = String(configs[index].modelId ?? ""); return { quickModelId: ready.get(modelId) === job.projectId ? modelId : undefined, id: job.id, name: jobDisplayName(job), storedName: job.name, projectId: job.projectId, project: job.project.name, model: names.get(String(configs[index].modelId ?? "")) ?? "Model unavailable", modelMetadata: modelMetadata.get(String(configs[index].modelId ?? "")) ?? null, state: job.state, archived: !!job.archivedAt, createdAt: job.createdAt.toISOString(), detections: typeof predictions.detectionCount === "number" ? predictions.detectionCount : null, images: typeof predictions.imageCount === "number" ? predictions.imageCount : images.length || null, duration: typeof predictions.durationSeconds === "number" ? predictions.durationSeconds : null, classes: [...new Set(images.flatMap((image) => Array.isArray(image.detections) ? image.detections.flatMap((detection) => typeof detection.className === "string" ? [detection.className] : []) : []))] }; });
  return <div className="space-y-5"><PageHeader section="Inference Studio" title="Results" sectionKey="inference" titleKey="results" descriptionKey="resultsDesc" description="Saved predictions. Counts represent detections across images, not unique physical objects."/>{items.length ? <ResultsList key={projectId} initialProjectId={projectId} items={items}/> : <EmptyState title={<I18nText message="routeNoSavedResults"/>} description={<I18nText message="routeResultsHelp"/>} action={<Link className="text-sm font-medium text-blue-700 underline dark:text-blue-300" href="/analysis-jobs"><I18nText message="startPrediction"/></Link>}/>}</div>;
}
