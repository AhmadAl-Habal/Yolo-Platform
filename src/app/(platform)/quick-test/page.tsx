import { I18nText } from "@/components/language-provider";
import { modelClassNames } from "@/lib/model-prediction";
import { PageHeader } from "@/components/ui/page-header";
import { QuickTestModel } from "@/components/quick-test-model";
import { db } from "@/server/db/client";
import { verifyTrustedModel } from "@/server/models/readiness";
import { modelDisplayName } from "@/lib/model-presentation";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";

export default async function QuickTestPage({ searchParams }: { searchParams: Promise<{ modelId?: string }> }) {
  const models = await db.modelRecord.findMany({ where: { status: "VALIDATED", archivedAt: null, project: { status: "ACTIVE" } }, include: { project: true }, orderBy: { createdAt: "desc" } });
  const ready = (await Promise.all(models.map(async (model) => ({ model, available: (await verifyTrustedModel(model)).ready })))).filter((item) => item.available).map((item) => ({ id: item.model.id, name: modelDisplayName(item.model), originalName: item.model.name, architecture: item.model.architecture, createdAt: item.model.createdAt.toISOString(), project: item.model.project.name, projectId: item.model.projectId, classes: modelClassNames(item.model.classMappingJson) }));
  return <div className="space-y-5"><PageHeader section="Inference Studio" title="Quick Test Model" sectionKey="inference" titleKey="quickTest" descriptionKey="quickTestDesc" description="Upload one image and run real inference using a trusted, validated checkpoint. Save successful results explicitly."/><Link className="me-4 text-sm text-blue-700 underline dark:text-blue-300" href="/analysis-jobs"><I18nText message="routePredictionLink"/></Link><Link className="text-sm text-blue-700 underline dark:text-blue-300" href="/knowledge-base"><I18nText message="routeKnowledgeLinks"/></Link>{ready.length ? <QuickTestModel models={ready} initialModelId={(await searchParams).modelId}/> : <EmptyState title={<I18nText message="routeNoReadyModel"/>} description={<I18nText message="routeReadyHelp"/>} action={<span className="flex flex-wrap justify-center gap-4"><Link className="text-sm font-medium text-blue-700 underline dark:text-blue-300" href="/models"><I18nText message="uiOpenModelRegistry"/></Link><Link className="text-sm font-medium text-blue-700 underline dark:text-blue-300" href="/system-status"><I18nText message="routeCheckEngine"/></Link></span>}/>}</div>;
}
