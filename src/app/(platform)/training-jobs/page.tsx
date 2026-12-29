import { readyModelProjects } from "@/server/models/quick-test";
import { jobDisplayName } from "@/server/jobs/display-name";
import { AdvancedTrainingStudio } from "@/components/advanced-training-studio";
import { db } from "@/server/db/client";
import { PageHeader } from "@/components/ui/page-header";
import { JobHistory } from "@/components/job-history";
import { jobHistory } from "@/server/jobs/history";
export default async function Page({ searchParams }: { searchParams: Promise<{ projectId?: string; datasetVersionId?: string; duplicate?: string; resume?: string; fromModelId?: string }> }) {
  const [projects, versions, sourceModels, prior, jobs] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    db.datasetVersion.findMany({ where: { status: "READY", dataset: { archivedAt: null } }, include: { dataset: true } }),
    db.modelRecord.findMany({ where: { status: "VALIDATED", archivedAt: null, artifactKey: { not: null } }, select: { id: true, projectId: true, name: true, architecture: true, notes: true } }),
    db.job.findMany({ where: { type: "TRAINING", state: "INTERRUPTED" }, select: { id: true, projectId: true, name: true, configurationJson: true } }),
    jobHistory("TRAINING"),
  ]);
  const ready = await readyModelProjects([...sourceModels.map(model=>model.id), ...jobs.flatMap(item=>item.resultModelId ? [item.resultModelId]:[])]);
  const interrupted = prior.flatMap((job) => { try { const config = JSON.parse(job.configurationJson); return typeof config.datasetVersionId === "string" && typeof config.architecture === "string" && typeof config.epochs === "number" && typeof config.device === "string" ? [{ id: job.id, projectId: job.projectId, name: job.name, architecture: config.architecture, epochs: config.epochs, datasetVersionId: config.datasetVersionId, device: config.device, settings: config }] : []; } catch { return []; } });
  const query = await searchParams;
  const original = query.duplicate && typeof query.duplicate === "string"
    ? await db.job.findFirst({ where: { id: query.duplicate, type: "TRAINING" }, select: { id: true, projectId: true, type: true, name: true, createdAt: true, configurationJson: true } }) : null;
  let copy;
  if (original) {
    try {
      const settings = JSON.parse(original.configurationJson);
      if (settings?.architecture && settings.datasetVersionId) copy = { projectId: original.projectId, name: jobDisplayName(original), settings };
    } catch { /* The form reports an unavailable configuration. */ }
  }
  const initialProjectId = projects.some((item) => item.id === query.projectId) ? query.projectId : undefined;
  const initialDatasetVersionId = versions.some((item) => item.id === query.datasetVersionId && item.dataset.projectId === initialProjectId) ? query.datasetVersionId : undefined;
  return <div className="space-y-6"><PageHeader section="Training Studio" title="Training Jobs" sectionKey="training" titleKey="trainingJobs" descriptionKey="trainingJobsDesc" description="Choose an architecture, configure training and monitor your experiments."/>
    <AdvancedTrainingStudio key={JSON.stringify(query)} fromModelId={query.fromModelId} resumeId={query.resume} duplicateId={query.duplicate} copy={copy} projects={projects} datasets={versions.map((item) => ({ id: item.id, projectId: item.dataset.projectId, label: `${item.dataset.name} v${item.version}` }))} initialProjectId={initialProjectId} initialDatasetVersionId={initialDatasetVersionId}
      models={sourceModels.map((model) => { let origin = "CUSTOM"; try { const note = JSON.parse(model.notes ?? "{}"); origin = note.origin === "portable-package" ? "IMPORTED" : note.origin === "dashboard-training" || note.origin === "phase2" ? "LOCAL" : "CUSTOM"; } catch { /* Older record */ } return { ...model, origin, ready: ready.has(model.id) }; })} interrupted={interrupted}/><hr className="section-divider"/><JobHistory title="Training" items={jobs.map(job=>({...job,quickModelId:job.resultModelId && ready.get(job.resultModelId)===job.projectId ? job.resultModelId : undefined}))}/></div>;
}
