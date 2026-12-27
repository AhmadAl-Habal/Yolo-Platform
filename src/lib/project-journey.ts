export type ProjectJourney = { projectId: string; datasetVersionId: string | null; modelId: string | null; hasFields: boolean; hasAssociations: boolean; hasResults: boolean };
export function nextProjectAction(state: ProjectJourney): { key: "predict" | "review" | "import" | "prepare"; label: string; href: string; explanation: string } {
  if (state.modelId && !state.hasResults) return { key: "predict", label: "Start Prediction", href: `/analysis-jobs?projectId=${encodeURIComponent(state.projectId)}`, explanation: "Use the ready model on one or more images. A dataset and Knowledge Base are optional for inference." };
  if (state.modelId && state.hasResults) return { key: "review", label: "Review saved results", href: "/results", explanation: "Reopen a prediction, inspect optional linked records and export its data." };
  if (!state.datasetVersionId) return { key: "import", label: "Import a dataset", href: `/datasets?projectId=${encodeURIComponent(state.projectId)}`, explanation: "Import a YOLO dataset to train, or register an existing trusted model in Model Registry." };
  return { key: "prepare", label: "Prepare a model", href: `/training-jobs?projectId=${encodeURIComponent(state.projectId)}&datasetVersionId=${encodeURIComponent(state.datasetVersionId)}`, explanation: "Install base weights and configure training, or register an existing trusted model." };
}
