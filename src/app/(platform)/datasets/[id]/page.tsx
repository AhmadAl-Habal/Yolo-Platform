import { notFound } from "next/navigation";
import { DatasetDetails } from "@/components/dataset-details";
import { db } from "@/server/db/client";
import { classColorsByName } from "@/lib/class-colors";
export default async function DatasetVersionPage({ params }: { params: Promise<{ id: string }> }) { const version = await db.datasetVersion.findUnique({ where: { id: (await params).id }, include: { dataset: true } }); if (!version) notFound(); const classes = await db.objectClass.findMany({ where: { projectId: version.dataset.projectId } }); return <DatasetDetails version={version} classColors={classColorsByName(classes)}/>; }
