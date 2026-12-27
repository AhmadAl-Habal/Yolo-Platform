import { I18nText } from "@/components/language-provider";
import Link from "next/link";
import { modelClassNames } from "@/lib/model-prediction";
import { AiStudio } from "@/components/ai-studio";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/server/db/client";
import { modelDisplayName } from "@/lib/model-presentation";
import { verifyTrustedModel } from "@/server/models/readiness";
import { quickTestConfig } from "@/server/quick-test";
import { JobHistory } from "@/components/job-history";
import { jobHistory } from "@/server/jobs/history";

export default async function Page({ searchParams }: { searchParams: Promise<{ projectId?: string; imageIds?: string }> }) {
  const query = await searchParams;
  const selectedIds = (query.imageIds ?? "").split(",").filter((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id)).slice(0, 100);
  const [projects, models, images, selectedImages, quickJobs, jobs] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    db.modelRecord.findMany({ where: { status: "VALIDATED", archivedAt: null, artifactKey: { not: null } } }),
    db.libraryImage.findMany({ where: { archivedAt: null }, select: { id: true, projectId: true, fileName: true }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.libraryImage.findMany({ where: { id: { in: selectedIds }, projectId: query.projectId ?? "", archivedAt: null }, select: { id: true, projectId: true, fileName: true } }),
    db.job.findMany({ where: { type: "ANALYSIS", configurationJson: { contains: '"quickTest":true' } }, select: { configurationJson: true } }),
    jobHistory("ANALYSIS"),
  ]);
  const hidden = new Set(quickJobs.map((job) => quickTestConfig(job.configurationJson)).filter((config) => config && !config.saved).map((config) => config?.temporaryImageId).filter(Boolean));
  const ready = (await Promise.all(models.map(async (model) => ({ model, available: (await verifyTrustedModel(model)).ready })))).filter((item) => item.available).map((item) => item.model);
  const choices = [...new Map([...selectedImages, ...images].filter((image) => !hidden.has(image.id)).map((image) => [image.id, image])).values()];
  return <div className="space-y-6"><PageHeader section="Inference Studio" title="Prediction" sectionKey="inference" titleKey="prediction" descriptionKey="predictionDesc" description="Choose a project and validated model, then predict one or more images. Results from batch predictions are saved automatically."/><div className="rounded-xl border bg-card p-4 text-sm"><strong><I18nText message="routePredictHow"/></strong><p className="mt-1 text-muted"><I18nText message="routePredictIntro"/> <Link href="/quick-test" className="font-medium text-blue-700 underline dark:text-blue-300"><I18nText message="quickTest"/></Link>.</p></div><AiStudio mode="inference" historyStates={Object.fromEntries(jobs.map((job) => [job.id, job.state]))} projects={projects} models={ready.map((model) => ({ id: model.id, projectId: model.projectId, name: modelDisplayName(model), originalName: model.name, architecture: model.architecture, createdAt: model.createdAt.toISOString(), version: model.version, classes: modelClassNames(model.classMappingJson) }))} initialImages={choices} initialProjectId={query.projectId} initialSelected={selectedImages.filter((image) => !hidden.has(image.id)).map((image) => image.id)}/><JobHistory title="Prediction Jobs" items={jobs}/></div>;
}
