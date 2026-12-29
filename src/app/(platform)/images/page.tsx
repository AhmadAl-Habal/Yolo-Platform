import { CatalogForm } from "@/components/catalog-form";
import { ImageLibraryGallery } from "@/components/image-library-gallery";
import { ImageOrganizer } from "@/components/image-organizer";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/server/db/client";
import { quickTestConfig } from "@/server/quick-test";

export default async function Page() {
  const [projects, images, quickJobs, sources, batches] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    db.libraryImage.findMany({ include: { project: true, source: true, batch: true }, orderBy: { createdAt: "desc" } }),
    db.job.findMany({ where: { type: "ANALYSIS", configurationJson: { contains: '"quickTest":true' } }, select: { configurationJson: true } }),
    db.imageSource.findMany({ include: { project: true, _count: { select: { images: true } } }, orderBy: { name: "asc" } }),
    db.imageBatch.findMany({ include: { project: true, _count: { select: { images: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const hidden = new Set(quickJobs.map((job) => quickTestConfig(job.configurationJson)).filter((config) => config && !config.saved).map((config) => config?.temporaryImageId).filter(Boolean));
  return <div className="space-y-6"><PageHeader section="Inference Studio" title="Image Library" sectionKey="inference" titleKey="images" descriptionKey="imagesDesc" description="Browse and reuse uploaded images for prediction. New files selected in Prediction are separate from existing library images. Exact duplicates are skipped within each project."/><ImageOrganizer sources={sources.map((item) => ({ id: item.id, name: item.name, description: item.description, project: item.project.name, archived: item.status === "ARCHIVED", images: item._count.images }))} batches={batches.map((item) => ({ id: item.id, name: item.name, description: item.description, project: item.project.name, archived: !!item.archivedAt, images: item._count.images }))}/><hr className="section-divider"/><div className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]"><CatalogForm projects={projects} kind="images" uploadSources={sources.filter(source => source.status === "ACTIVE").map(({ id, projectId, name }) => ({ id, projectId, name }))}/><ImageLibraryGallery images={images.filter((item) => !hidden.has(item.id)).map((item) => ({ id: item.id, projectId: item.projectId, projectName: item.project.name, fileName: item.fileName, displayName: item.displayName, archived: !!item.archivedAt, source: item.source?.name, batch: item.batch?.name, width: item.width, height: item.height, bytes: item.bytes, createdAt: item.createdAt.toISOString() }))}/></div></div>;
}
