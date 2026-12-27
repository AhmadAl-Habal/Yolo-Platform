import { notFound } from "next/navigation";
import { DatasetDetails } from "@/components/dataset-details";
import { db } from "@/server/db/client";
import { classColorsByName } from "@/lib/class-colors";
import { DatasetManagement } from "@/components/dataset-management";
import { stat } from "node:fs/promises";
import path from "node:path";
import { storagePath } from "@/server/storage/service";
export default async function DatasetVersionPage({ params }: { params: Promise<{ id: string }> }) { const version = await db.datasetVersion.findUnique({ where: { id: (await params).id }, include: { dataset: true, models: { select: { id: true, name: true } } } }); if (!version) notFound(); const [classes, jobs, archiveAvailable] = await Promise.all([db.objectClass.findMany({ where: { projectId: version.dataset.projectId } }), db.job.findMany({ where: { projectId: version.dataset.projectId, type: "TRAINING", configurationJson: { contains: version.id } }, select: { id: true, name: true, state: true } }), stat(path.join(storagePath("datasets", version.storageKey), "original-archive.zip")).then((file) => file.isFile()).catch(() => false)]); return <div className="space-y-5"><DatasetDetails version={version} classColors={classColorsByName(classes)}/><DatasetManagement dataset={version.dataset} versionId={version.id} version={version} models={version.models} jobs={jobs} archiveAvailable={archiveAvailable}/></div>; }
