import { readyModelProjects } from "@/server/models/quick-test";
import { notFound } from "next/navigation";
import Link from "next/link";
import { I18nText } from "@/components/language-provider";
import { DatasetDetails } from "@/components/dataset-details";
import { db } from "@/server/db/client";
import { classColorsByName } from "@/lib/class-colors";
import { DatasetManagement } from "@/components/dataset-management";
import { stat } from "node:fs/promises";
import path from "node:path";
import { storagePath } from "@/server/storage/service";
export default async function DatasetVersionPage({ params }: { params: Promise<{ id: string }> }) { const version = await db.datasetVersion.findUnique({ where: { id: (await params).id }, include: { dataset: true, models: { select: { id: true, name: true } } } }); if (!version) notFound(); const [ready, classes, jobs, archiveAvailable] = await Promise.all([readyModelProjects(version.models.map(model=>model.id)),db.objectClass.findMany({ where: { projectId: version.dataset.projectId } }), db.job.findMany({ where: { projectId: version.dataset.projectId, type: "TRAINING", configurationJson: { contains: version.id } }, select: { id: true, name: true, state: true } }), stat(path.join(storagePath("datasets", version.storageKey), "original-archive.zip")).then((file) => file.isFile()).catch(() => false)]); return <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-accent">
    <Link href={`/datasets?projectId=${version.dataset.projectId}`}><I18nText message="datasetVersions"/></Link>
    {version.status === "READY" && !version.dataset.archivedAt && <Link href={`/training-jobs?projectId=${version.dataset.projectId}&datasetVersionId=${version.id}`}><I18nText message="overviewTrainingStudio"/></Link>}
  </div><DatasetDetails version={version} classColors={classColorsByName(classes)}/><DatasetManagement dataset={version.dataset} versionId={version.id} version={version} models={version.models.map(model=>({...model, quickProjectId:ready.get(model.id)===version.dataset.projectId ? version.dataset.projectId : undefined}))} jobs={jobs} archiveAvailable={archiveAvailable}/></div>; }
