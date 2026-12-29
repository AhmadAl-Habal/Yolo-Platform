import { DatasetImporter } from "@/components/dataset-importer";
import { DatasetList } from "@/components/dataset-list";
import { db } from "@/server/db/client";
import { PageHeader } from "@/components/ui/page-header";
import { DatasetFormatGuide } from "@/components/dataset-format-guide";
export default async function DatasetsPage({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const [projects, versions] = await Promise.all([db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }), db.datasetVersion.findMany({ include: { dataset: { include: { project: true } } }, orderBy: { createdAt: "desc" } })]);
  const items = versions.map((version) => { let summary: { splitCounts?: Record<string, number>; objectCount?: number } = {}; let classes: unknown[] = []; try { summary = JSON.parse(version.statisticsJson); classes = JSON.parse(version.classMappingJson); } catch { /* older record */ } return { id: version.id, name: version.dataset.name, project: version.dataset.project.name, version: version.version, status: version.status, archived: !!version.dataset.archivedAt, createdAt: version.createdAt.toISOString(), images: Object.values(summary.splitCounts ?? {}).reduce((sum, count) => sum + count, 0), classes: classes.length, annotations: summary.objectCount ?? 0 }; });
  const selected = (await searchParams).projectId;
  return <div className="space-y-6"><PageHeader section="Training Studio" title="Datasets" sectionKey="training" titleKey="datasets" descriptionKey="datasetsDesc" description="Import and manage YOLO dataset versions. Validation status reflects real split and image checks."/><div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"><DatasetImporter projects={projects} initialProjectId={projects.some((item) => item.id === selected) ? selected : undefined}/><DatasetFormatGuide/></div><hr className="section-divider"/><DatasetList items={items}/></div>;
}
