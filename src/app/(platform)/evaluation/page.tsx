import { EvaluationDashboard } from "@/components/evaluation-dashboard";
import { loadEvaluationModels } from "@/server/evaluation/load";

export default async function Evaluation({ searchParams }: { searchParams: Promise<{ modelId?: string }> }) {
  const [params, models] = await Promise.all([searchParams, loadEvaluationModels()]);
  return <EvaluationDashboard models={models} initialModelId={params.modelId}/>;
}
