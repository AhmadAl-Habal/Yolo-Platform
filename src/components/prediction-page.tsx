import { modelClassNames } from "@/lib/model-prediction";
import { AiStudio } from "@/components/ai-studio";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/server/db/client";
import { modelDisplayName } from "@/lib/model-presentation";
import { verifyTrustedModel } from "@/server/models/readiness";
import { quickTestConfig } from "@/server/quick-test";
import { JobHistory } from "@/components/job-history";
import { jobHistory } from "@/server/jobs/history";

export type PredictionQuery = { projectId?: string; imageIds?: string; modelId?: string; mode?: string; duplicate?: string };

export async function PredictionPage({ query, quick = false }: { query: PredictionQuery; quick?: boolean }) {
  const quickMode = query.mode === "quick" || (query.mode !== "job" && quick);
  const selectedIds = (typeof query.imageIds === "string" ? query.imageIds : "").split(",").filter((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id)).slice(0, 100);
  const [projects, models, images, selectedImages, quickJobs, jobs] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    db.modelRecord.findMany({ where: { status: "VALIDATED", archivedAt: null, artifactKey: { not: null }, project: { status: "ACTIVE" } }, orderBy: { createdAt: "desc" } }),
    db.libraryImage.findMany({ where: { archivedAt: null }, select: { id: true, projectId: true, fileName: true }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.libraryImage.findMany({ where: { id: { in: selectedIds }, projectId: typeof query.projectId === "string" ? query.projectId : "", archivedAt: null }, select: { id: true, projectId: true, fileName: true } }),
    db.job.findMany({ where: { type: "ANALYSIS", configurationJson: { contains: '"quickTest":true' } }, select: { configurationJson: true } }),
    jobHistory("ANALYSIS"),
  ]);
  const hidden = new Set(quickJobs.map((job) => quickTestConfig(job.configurationJson)).filter((config) => config && !config.saved).map((config) => config?.temporaryImageId).filter(Boolean));
  const ready = (await Promise.all(models.map(async (model) => ({ model, available: (await verifyTrustedModel(model)).ready })))).filter((item) => item.available).map((item) => item.model);
  const choices = [...new Map([...selectedImages, ...images].filter((image) => !hidden.has(image.id)).map((image) => [image.id, image])).values()];
  const readyIds = new Map(ready.map(m=>[m.id,m.projectId]));
  const initial = ready.find(model => model.id === query.modelId && (!query.projectId || model.projectId === query.projectId));
  const projectId = query.projectId ?? initial?.projectId ?? (quickMode ? ready[0]?.projectId : undefined);
  const selected = initial ?? (quickMode && !query.modelId ? ready.find(model => model.projectId === projectId) : undefined);

  return <div className="space-y-5">
    <PageHeader section="Inference Studio" title="Prediction" sectionKey="inference" titleKey="prediction"/>
    <AiStudio duplicateId={query.duplicate} mode="inference" initialQuick={quickMode}
      initialProjectId={projectId} initialModelId={selected?.id} projects={projects}
      models={ready.map(model => ({
        id: model.id, projectId: model.projectId, name: modelDisplayName(model), originalName: model.name,
        architecture: model.architecture, createdAt: model.createdAt.toISOString(), version: model.version,
        classes: modelClassNames(model.classMappingJson),
      }))}
      initialImages={choices} initialSelected={selectedImages.filter(image => !hidden.has(image.id)).map(image => image.id)}
      historyStates={Object.fromEntries(jobs.map(job => [job.id, job.state]))}
      history={<JobHistory title="Prediction Jobs" items={jobs.map(job=>({...job,quickModelId: job.predictionModelId && readyIds.get(job.predictionModelId)===job.projectId ? job.predictionModelId : undefined}))}/>}/>
  </div>;
}
