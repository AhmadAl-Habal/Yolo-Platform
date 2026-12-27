import { describe, expect, it } from "vitest";
import { nextProjectAction, type ProjectJourney } from "@/lib/project-journey";
const empty: ProjectJourney = { projectId: "project-1", datasetVersionId: null, modelId: null, hasFields: false, hasAssociations: false, hasResults: false };
describe("project overview next action", () => {
  it("offers dataset import when no model or dataset exists", () => { expect(nextProjectAction(empty).href).toBe("/datasets?projectId=project-1"); });
  it("directs a project with a dataset but no ready model to training", () => { expect(nextProjectAction({ ...empty, datasetVersionId: "version-1" }).href).toBe("/training-jobs?projectId=project-1&datasetVersionId=version-1"); });
  it("does not require a training dataset or Knowledge Base to use a trusted model", () => { expect(nextProjectAction({ ...empty, modelId: "model-1" }).href).toBe("/analysis-jobs?projectId=project-1"); });
  it("offers saved results when a ready model and prior results exist", () => { expect(nextProjectAction({ ...empty, modelId: "model-1", hasResults: true }).href).toBe("/results"); });
});
