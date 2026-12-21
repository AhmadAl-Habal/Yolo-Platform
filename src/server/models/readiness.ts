import { stat } from "node:fs/promises";
import path from "node:path";

export type ModelForReadiness = { projectId: string; status: string; format: string; artifactKey: string | null };

export async function modelArtifactExists(model: ModelForReadiness): Promise<boolean> {
  if (!model.artifactKey) return false;
  const [projectId, fileName, extra] = model.artifactKey.split("/");
  if (extra || projectId !== model.projectId || !/^[a-zA-Z0-9_-]+$/.test(projectId ?? "") || !/^[a-zA-Z0-9_.-]+$/.test(fileName ?? "") || fileName === "." || fileName === "..") return false;
  const root = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files", "models");
  try { return (await stat(path.join(root, projectId, fileName))).isFile(); } catch { return false; }
}

export function modelReadiness(model: ModelForReadiness, artifactExists: boolean): { label: string; ready: boolean; detail: string } {
  if (model.status === "REGISTERED") return { label: "Registered", ready: false, detail: "The imported checkpoint has not been validated and cannot run inference." };
  if (model.status !== "VALIDATED") return { label: model.status, ready: false, detail: "This model is not validated for inference." };
  if (model.format !== "PYTORCH") return { label: "Validated", ready: false, detail: "This model format is not supported by the current inference engine." };
  if (!artifactExists) return { label: "Validated", ready: false, detail: "The local checkpoint file is unavailable. Transfer it before inference." };
  return { label: "Ready for inference", ready: true, detail: "Validated PyTorch checkpoint found locally. The AI engine must also be running." };
}
