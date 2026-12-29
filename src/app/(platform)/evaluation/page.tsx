import { readyModelProjects } from "@/server/models/quick-test";
import { EvaluationDashboard } from "@/components/evaluation-dashboard";
import { loadEvaluationModels } from "@/server/evaluation/load";

export default async function Evaluation({ searchParams }: { searchParams: Promise<{ modelId?: string }> }) {
  const [params, models] = await Promise.all([searchParams, loadEvaluationModels()]);
  const ready = await readyModelProjects(models.map(m=>m.id));
  return <EvaluationDashboard models={models.map(model=>({...model, quickProjectId:ready.get(model.id)}))} initialModelId={params.modelId}/>;
}
