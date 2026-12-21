import Link from "next/link";
import { Boxes, CalendarDays, Database, Layers3 } from "lucide-react";
import { RenameModel } from "@/components/rename-model";
import { CatalogForm } from "@/components/catalog-form";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/server/db/client";
import { loadEvaluationModels } from "@/server/evaluation/load";
import { formatUtcDate, modelDisplayName } from "@/lib/model-presentation";
import { modelArtifactExists, modelReadiness } from "@/server/models/readiness";

export default async function Models() {
  const [models, evaluated, projects] = await Promise.all([
    db.modelRecord.findMany({ include: { project: true, datasetVersion: { include: { dataset: true } } }, orderBy: { createdAt: "desc" } }),
    loadEvaluationModels(),
    db.project.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } }),
  ]);
  const evaluations = new Map(evaluated.map((item) => [item.id, item]));
  const readiness = new Map(await Promise.all(models.map(async (model) => [model.id, modelReadiness(model, await modelArtifactExists(model))] as const)));
  return <div className="space-y-5"><PageHeader section="Model intelligence" title="Model Registry" description="Registered checkpoints and saved evaluation records. Rename a model without changing its artifact or relationships."/><details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer text-sm font-semibold">Register an existing model artifact</summary><p className="my-3 text-sm text-muted">A new import is registered for review. Trained checkpoints are already listed below; importing a file does not run evaluation or establish compatible class mappings.</p><CatalogForm projects={projects} kind="model"/></details>
    {models.length ? <div className="grid gap-4 lg:grid-cols-2">{models.map((model) => {
      const evaluation = evaluations.get(model.id);
      const availability = readiness.get(model.id)!;
      return <article key={model.id} className="rounded-xl border bg-card p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold">{modelDisplayName(model)}</h2><p className="mt-1 text-sm text-muted">{model.project.name} · {model.datasetVersion?.dataset.name ?? "Dataset unavailable"}</p></div><div className="flex flex-wrap gap-1"><StatusBadge status={model.status}/>{availability.ready && <StatusBadge status="Ready for inference"/>}</div></div><p className="mt-3 text-xs text-muted">{availability.detail}</p>
        <div className="mt-4 grid gap-3 border-y py-4 text-sm sm:grid-cols-2"><div className="flex gap-2"><CalendarDays size={16} className="mt-0.5 text-blue-600"/><div><p className="text-xs text-muted">Training date</p><p>{formatUtcDate(evaluation?.trainingStartedAt)}</p></div></div><div className="flex gap-2"><Boxes size={16} className="mt-0.5 text-teal-600"/><div><p className="text-xs text-muted">Model created</p><p>{formatUtcDate(model.createdAt)}</p></div></div><div className="flex gap-2"><Layers3 size={16} className="mt-0.5 text-violet-600"/><div><p className="text-xs text-muted">Architecture · epochs completed</p><p>{model.architecture ?? "Unavailable"} · {evaluation?.epochsCompleted ?? "Unavailable"}</p></div></div><div className="flex gap-2"><Database size={16} className="mt-0.5 text-amber-600"/><div><p className="text-xs text-muted">Dataset version</p><p>{model.datasetVersion ? `v${model.datasetVersion.version}` : "Unavailable"}</p></div></div></div>
        <div className="mt-4 flex flex-wrap items-center gap-2"><RenameModel id={model.id} name={modelDisplayName(model)}/>{model.status === "VALIDATED" && <Link href={`/evaluation?modelId=${model.id}`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">View evaluation</Link>}</div>
        <details className="mt-4 text-xs text-muted"><summary className="cursor-pointer font-medium text-foreground">Technical details</summary><p className="mt-2 break-all">Model ID: <code>{model.id}</code></p><p>Version: {model.version}</p><p className="break-all">Artifact key: <code>{model.artifactKey ?? "Unavailable"}</code></p></details>
      </article>;
    })}</div> : <EmptyState title="No models registered" description="Train a model or import an existing artifact to begin."/>}
  </div>;
}
