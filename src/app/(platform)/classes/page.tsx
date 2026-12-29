import { KnowledgeOnly } from "@/components/optional-features";
import { I18nText } from "@/components/language-provider";
import { CatalogForm } from "@/components/catalog-form";
import { ClassBrowser } from "@/components/class-browser";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/server/db/client";
import { resolveClassColors } from "@/lib/class-colors";
import { isTemporaryQuickTest } from "@/server/quick-test";
import Link from "next/link";

export default async function Page() {
  const [projects, classes, versions, models, jobs] = await Promise.all([
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
    db.objectClass.findMany({ include: { project: true }, orderBy: { displayName: "asc" } }),
    db.datasetVersion.findMany({ select: { classMappingJson: true, statisticsJson: true, dataset: { select: { projectId: true } } } }),
    db.modelRecord.findMany({ select: { projectId: true, classMappingJson: true } }),
    db.job.findMany({ where: { type: "ANALYSIS", state: "COMPLETED", artifactRefsJson: { not: null } }, select: { projectId: true, configurationJson: true, artifactRefsJson: true } }),
  ]);
  const colors = resolveClassColors(classes);
  const contains = (mapping: string, name: string) => { try { return (JSON.parse(mapping) as Array<{ name: string }>).some((item) => item.name === name); } catch { return false; } };
  const detectionCounts = new Map<string, number>();
  for (const job of jobs) {
    if (isTemporaryQuickTest(job.configurationJson)) continue;
    try { const refs = JSON.parse(job.artifactRefsJson ?? "{}"); for (const image of refs.predictions?.images ?? []) for (const detection of image.detections ?? []) { const key = `${job.projectId}:${detection.className}`; detectionCounts.set(key, (detectionCounts.get(key) ?? 0) + 1); } } catch { /* historical result unavailable */ }
  }
  const items = classes.map((item) => ({ id: item.id, name: item.displayName, stableKey: item.stableKey, label: item.label, description: item.description, project: item.project.name, projectId: item.projectId, color: colors.get(item.id)!, versionCount: versions.filter((version) => version.dataset.projectId === item.projectId && contains(version.classMappingJson, item.displayName)).length, modelCount: models.filter((model) => model.projectId === item.projectId && contains(model.classMappingJson, item.displayName)).length, annotationCount: versions.filter((version) => version.dataset.projectId === item.projectId).reduce((sum, version) => { try { return sum + (JSON.parse(version.statisticsJson).perClass?.[item.displayName] ?? 0); } catch { return sum; } }, 0), detectionCount: detectionCounts.get(`${item.projectId}:${item.displayName}`) ?? 0 }));
  return <div className="space-y-6"><PageHeader section="Training Studio" title="Classes" sectionKey="training" titleKey="classes" descriptionKey="classesDesc" description="Edit presentation labels and colors without changing immutable YOLO mappings or historical models."/><KnowledgeOnly><Link className="text-sm text-blue-700 underline dark:text-blue-300" href="/knowledge-base"><I18nText message="routeClassKnowledge"/></Link></KnowledgeOnly><div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,0.65fr)_minmax(0,1.35fr)]"><CatalogForm projects={projects} kind="class"/><ClassBrowser items={items}/></div></div>;
}
