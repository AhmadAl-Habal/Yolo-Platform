import { readFile, realpath, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

export type ModelForReadiness = { projectId: string; status: string; format: string; artifactKey: string | null };

export type TrustedModel = ModelForReadiness & { classMappingJson: string; architecture: string | null };
export async function verifyTrustedModel(model: TrustedModel): Promise<{ ready: boolean; label: string; detail: string; code: string }> {
  if (model.status === "REGISTERED") return { ready: false, label: "Unverified", code: "MODEL_UNVERIFIED", detail: "Imported weights require an explicit trusted validation workflow before inference." };
  if (model.status !== "VALIDATED") return { ready: false, label: model.status, code: "MODEL_NOT_VALIDATED", detail: "Model validation has not succeeded." };
  if (model.format !== "PYTORCH" || !/^yolo11[nsmlx]$/i.test(model.architecture ?? "")) return { ready: false, label: "Incompatible", code: "MODEL_INCOMPATIBLE", detail: "The current engine supports validated YOLO11 PyTorch object-detection checkpoints." };
  if (!model.artifactKey) return { ready: false, label: "Missing artifact", code: "MODEL_ARTIFACT_MISSING", detail: "The checkpoint has not been registered locally." };
  const [projectId, fileName, extra] = model.artifactKey.split("/");
  if (extra || projectId !== model.projectId || !/^[a-zA-Z0-9_-]+$/.test(projectId ?? "") || !/^[a-zA-Z0-9_.-]+\.pt$/.test(fileName ?? "")) return { ready: false, label: "Incompatible", code: "MODEL_INCOMPATIBLE", detail: "The model artifact reference is outside this project's authorized model directory." };
  const root = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files", "models", projectId);
  const artifact = path.join(root, fileName);
  let resolved: string;
  let resolvedManifest: string;
  try {
    const resolvedRoot = await realpath(root);
    resolved = await realpath(artifact);
    resolvedManifest = await realpath(`${artifact}.manifest.json`);
    if (!resolved.startsWith(`${resolvedRoot}${path.sep}`) || !resolvedManifest.startsWith(`${resolvedRoot}${path.sep}`) || !(await stat(resolved)).isFile()) throw new Error("Missing checkpoint");
  } catch { return { ready: false, label: "Missing artifact", code: "MODEL_ARTIFACT_MISSING", detail: "The local checkpoint or trusted manifest is unavailable or outside the authorized model directory." }; }
  try {
    const manifest = JSON.parse(await readFile(resolvedManifest, "utf8")) as Record<string, unknown>;
    const checksum = createHash("sha256").update(await readFile(resolved)).digest("hex");
    const mapping = JSON.parse(model.classMappingJson) as unknown;
    if (manifest.format !== "PYTORCH" || manifest.sha256 !== checksum || !Array.isArray(manifest.classMapping) || JSON.stringify(manifest.classMapping) !== JSON.stringify(mapping) || manifest.architecture !== model.architecture || manifest.task != null && manifest.task !== "detect") return { ready: false, label: "Failed validation", code: "MODEL_MANIFEST_INVALID", detail: "Checkpoint checksum, task, architecture or class mapping does not match its trusted local manifest." };
    return { ready: true, label: "Ready for inference", code: "MODEL_READY", detail: "Trusted local checkpoint, checksum, architecture and class mapping verified. The engine is checked when inference starts." };
  } catch { return { ready: false, label: "Failed validation", code: "MODEL_MANIFEST_INVALID", detail: "The local checkpoint or trusted manifest could not be read and validated." }; }
}
