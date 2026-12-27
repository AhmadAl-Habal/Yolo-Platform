/** Read only class names declared in a validated model mapping. */
export function modelClassNames(mapping: string): string[] {
  try {
    const value: unknown = JSON.parse(mapping);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => item && typeof item === "object" && "name" in item && typeof item.name === "string" && item.name.trim() ? [item.name.trim()] : []);
  } catch { return []; }
}

type SelectionReason = "reasonImage" | "reasonLimit";
type BlockReason = SelectionReason | "reasonBusy" | "reasonAwaiting" | "reasonProject" | "reasonModel" | "reasonChecking" | "reasonOffline";

export function predictionSelectionKey(existingCount: number, newCount: number): SelectionReason | null {
  const total = existingCount + newCount;
  if (total === 0) return "reasonImage";
  if (total > 100) return "reasonLimit";
  return null;
}

export function predictionBlockKey(input: { projectId: string; modelId: string; existingCount: number; newCount: number; engine: "checking" | "ready" | "offline"; busy: boolean; awaitingJob: boolean }): BlockReason | null {
  if (input.busy) return "reasonBusy";
  if (input.awaitingJob) return "reasonAwaiting";
  if (!input.projectId) return "reasonProject";
  if (!input.modelId) return "reasonModel";
  if (input.engine === "checking") return "reasonChecking";
  if (input.engine === "offline") return "reasonOffline";
  return predictionSelectionKey(input.existingCount, input.newCount);
}

/** Retained for callers that need the established English descriptions. */
export function predictionSelectionError(existingCount: number, newCount: number): string | null {
  const key = predictionSelectionKey(existingCount, newCount);
  return key ? translate("en", key) : null;
}
export function predictionBlockReason(input: Parameters<typeof predictionBlockKey>[0]): string | null {
  const key = predictionBlockKey(input);
  return key ? translate("en", key) : null;
}

/** Unknown hardware is not evidence that CUDA can be used. */
export function defaultPredictionDevice(cudaAvailable: boolean | null): "cpu" | "cuda" {
  return cudaAvailable === true ? "cuda" : "cpu";
}
import { translate } from "@/lib/i18n";

