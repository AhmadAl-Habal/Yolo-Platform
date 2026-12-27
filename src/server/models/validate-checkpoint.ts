import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { aiEngine } from "@/server/ai/client";
import { authorizedStoredFile } from "@/server/storage/service";
import { verifyTrustedModel, type TrustedModel } from "@/server/models/readiness";

export class CheckpointValidationError extends Error { constructor(public code: string, message: string) { super(message); } }

/** The same trust checks for an explicitly supplied checksum, used by the UI and local imports. */
export async function validateCheckpoint(model: TrustedModel, expectedSha256: string) {
  if (!/^[a-f0-9]{64}$/.test(expectedSha256) || !model.artifactKey) throw new CheckpointValidationError("CHECKSUM_REQUIRED", "A trusted SHA-256 and checkpoint are required.");
  const [projectId, fileName, extra] = model.artifactKey.split("/");
  if (extra || projectId !== model.projectId || !/^[A-Za-z0-9_.-]+\.pt$/.test(fileName ?? "")) throw new CheckpointValidationError("CHECKPOINT_PATH_INVALID", "Invalid model artifact reference.");
  const digest = createHash("sha256").update(await readFile(await authorizedStoredFile("models", projectId, fileName))).digest("hex");
  if (digest !== expectedSha256) throw new CheckpointValidationError("CHECKPOINT_CHECKSUM_MISMATCH", "Checkpoint checksum does not match the supplied trusted value.");
  const readiness = await verifyTrustedModel({ ...model, status: "VALIDATED" });
  if (!readiness.ready) throw new CheckpointValidationError(readiness.code, readiness.detail);
  const engine = await aiEngine.validateModel(model.artifactKey);
  if (engine.valid !== true || engine.task !== "detect") throw new CheckpointValidationError("CHECKPOINT_ENGINE_REJECTED", "The AI engine did not validate this detection checkpoint.");
  return digest;
}
