import { suggestOcrClasses } from "@/lib/ocr-classes";
import { I18nText } from "@/components/language-provider";
import { stat } from "node:fs/promises";
import path from "node:path";
import { CatalogForm } from "@/components/catalog-form";
import { ModelRegistry } from "@/components/model-registry";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/server/db/client";
import { loadEvaluationModels } from "@/server/evaluation/load";
import { modelClassNames } from "@/lib/model-prediction";
import { modelDisplayName } from "@/lib/model-presentation";
import { verifyTrustedModel } from "@/server/models/readiness";
import { storagePath } from "@/server/storage/service";

export default async function Models({ searchParams }: { searchParams: Promise<{ projectId?: string; modelId?: string }> }) {
  const { projectId, modelId } = await searchParams;
  const [models, evaluated, projects] = await Promise.all([
    db.modelRecord.findMany({ include: { project: true, datasetVersion: { include: { dataset: true } } }, orderBy: { createdAt: "desc" } }),
    loadEvaluationModels(), db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
  ]);
  const evaluations = new Map(evaluated.map((item) => [item.id, item]));
  const items = await Promise.all(models.map(async (model) => {
    const evaluation = evaluations.get(model.id), readiness = await verifyTrustedModel(model);
    let size: number | null = null;
    if (model.artifactKey) {
      const [projectId, fileName, extra] = model.artifactKey.split("/");
      if (!extra && projectId === model.projectId && /^[A-Za-z0-9_.-]+$/.test(fileName ?? "")) try { size = (await stat(path.join(/* turbopackIgnore: true */ storagePath("models", projectId), fileName))).size; } catch { /* missing checkpoint */ }
    }
    let notes: Record<string, unknown> = {}; let tags: string[] = [];
    try { const value: unknown = JSON.parse(model.notes ?? "{}"); if (value && typeof value === "object" && !Array.isArray(value)) notes = value as Record<string, unknown>; } catch { /* old note */ }
    try { const value: unknown = JSON.parse(model.tagsJson); if (Array.isArray(value)) tags = value.filter((tag): tag is string => typeof tag === "string"); } catch { /* old tags */ }
    const recorded = notes.provenance && typeof notes.provenance === "object" && !Array.isArray(notes.provenance) ? notes.provenance as Record<string, unknown> : {};
    const effective = notes.effectiveConfiguration && typeof notes.effectiveConfiguration === "object" && !Array.isArray(notes.effectiveConfiguration) ? notes.effectiveConfiguration as Record<string, unknown> : {};
    const experiment = Object.fromEntries(["initializationMode", "baseModelId", "sourceSha256", "python", "torch", "ultralytics", "device"].flatMap((key) =>
      typeof recorded[key] === "string" && recorded[key] ? [[key, recorded[key]]] : []));
    if (typeof effective.resolvedOptimizer === "string") experiment.resolvedOptimizer = effective.resolvedOptimizer;
    return { id: model.id, projectId: model.projectId, ocrCompatible: model.project.status === 'ACTIVE' && (suggestOcrClasses(modelClassNames(model.classMappingJson)).relevant || !!notes.identifierConfig || !!notes.previousIdentifierConfig), project: model.project.name, name: modelDisplayName(model), originalName: model.name, version: model.version, architecture: model.architecture, classes: modelClassNames(model.classMappingJson), status: model.status, archived: !!model.archivedAt, description: model.description, tags, createdAt: model.createdAt.toISOString(), trainingAt: evaluation?.trainingStartedAt ?? null, trainingJobId: typeof notes.jobId === "string" ? notes.jobId : null, dataset: model.datasetVersion ? `${model.datasetVersion.dataset.name} v${model.datasetVersion.version}` : null, epochs: evaluation?.epochsCompleted ?? (typeof notes.epochsCompleted === "number" ? notes.epochsCompleted : null), size, precision: evaluation?.validation?.scores.precision ?? null, recall: evaluation?.validation?.scores.recall ?? null, map50: evaluation?.validation?.scores.mAP50 ?? null, map95: evaluation?.validation?.scores.mAP50_95 ?? null, provenance: typeof notes.origin === "string" ? notes.origin.replaceAll("-", " ") : model.datasetVersionId ? "Local training" : "External import", provenanceCode: typeof notes.origin === "string" ? notes.origin : model.datasetVersionId ? "local-training" : "external-import", experiment, readiness: model.project.status === "ACTIVE" && !model.archivedAt ? readiness.label : "ARCHIVED", ready: readiness.ready && model.project.status === "ACTIVE" && !model.archivedAt };
  }));
  const linked = items.find(item => item.id === modelId && (!projectId || projectId === item.projectId));
  return <div className="space-y-5"><PageHeader section="Model intelligence" title="Model Registry" sectionKey="modelIntelligence" titleKey="models" descriptionKey="modelsDesc" description="Manage checkpoints, provenance and portable packages. Imported models remain unverified until explicitly validated."/><details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer text-sm font-semibold"><I18nText message="routeRegisterArtifact"/></summary><p className="my-3 text-sm text-muted"><I18nText message="routeRegisterHelp"/></p><CatalogForm projects={projects} kind="model"/></details><hr className="section-divider"/><ModelRegistry key={JSON.stringify([projectId, modelId])} initialProjectId={projectId ?? linked?.projectId} initialModelId={linked?.id} items={items} projects={projects}/></div>;
}
