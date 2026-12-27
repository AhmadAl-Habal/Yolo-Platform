import { inferenceDefaults } from "@/lib/inference-defaults";
import { z } from "zod";
export const quickTestInput = z.object({ modelId: z.string().min(1, "Select a model."), confidence: z.coerce.number().min(0.01, "Confidence must be at least 0.01.").max(1, "Confidence cannot exceed 1.").default(inferenceDefaults.confidence), iou: z.coerce.number().min(0.01, "NMS IoU must be at least 0.01.").max(1, "NMS IoU cannot exceed 1.").default(inferenceDefaults.iou), device: z.enum(["cpu", "cuda"]) });
export type QuickTestConfig = { quickTest: true; saved: boolean; modelId: string; imageIds: string[]; temporaryImageId?: string; confidence: number; iou: number; device: "cpu" | "cuda"; identifierConfig?: { plateClasses: string[]; vehicleClasses: string[] } };
export function quickTestConfig(value: string): QuickTestConfig | null {
  try { const config = JSON.parse(value) as QuickTestConfig; return config.quickTest === true && typeof config.saved === "boolean" ? config : null; } catch { return null; }
}
export const isTemporaryQuickTest = (value: string) => quickTestConfig(value)?.saved === false;
export const shouldCleanupQuickTest = (value: string, state: string, createdAt: Date, now: Date) => isTemporaryQuickTest(value) && ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(state) && createdAt.getTime() < now.getTime() - 24 * 60 * 60 * 1000;
