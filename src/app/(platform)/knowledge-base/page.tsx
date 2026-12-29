import { DisabledFeature, KnowledgeOnly } from "@/components/optional-features";
import { I18nText } from "@/components/language-provider";
import { PageHeader } from "@/components/ui/page-header";
import { KnowledgeManager } from "@/components/knowledge-manager";
import { db } from "@/server/db/client";

export default async function Page({ searchParams }: { searchParams: Promise<{ project?: string; record?: string }> }) {
  const projects = await db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const query = await searchParams;
  return <KnowledgeOnly fallback={<DisabledFeature/>}><div className="space-y-5"><PageHeader section="Inference Studio" title="Knowledge Base" sectionKey="inference" titleKey="knowledge" descriptionKey="knowledgeDesc" description="Store project-specific information and connect it to reviewed detections."/><section className="rounded-xl border bg-card p-4 text-sm leading-6"><p><I18nText message="routeKnowledgeIntro"/></p><p className="mt-2 text-muted"><I18nText message="routeKnowledgeVehicle"/></p></section><hr className="section-divider"/><KnowledgeManager key={[query.project,query.record].join(":")} projects={projects} initialProjectId={projects.some((item) => item.id === query.project) ? query.project : query.project ? "" : undefined} initialRecordId={query.record}/></div></KnowledgeOnly>;
}
