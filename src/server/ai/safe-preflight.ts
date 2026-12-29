import type { z } from "zod";
import { trainingPreflightSchema } from "@/server/ai/contracts";

type Preflight = z.infer<typeof trainingPreflightSchema>;
const messages: Record<string, string> = {
  BASE_WEIGHTS_UNAVAILABLE: "Base weights are unavailable or failed verification. Review the engine log and reinstall if necessary.", CUSTOM_CHECKPOINT_UNAVAILABLE: "The custom checkpoint could not be verified. Review the engine log and selected model.", RESUME_CHECKPOINT_UNAVAILABLE: "The resume checkpoint could not be verified. Review the engine log and selected experiment.",
  CUDA_OUT_OF_MEMORY: "GPU memory exhausted. Close other GPU apps. For training, retry with YOLO11n and Low Memory, or choose CPU.", CPU_ONLY: "CPU-only PyTorch is installed. To use NVIDIA, install ai/requirements/cuda.txt in ai/.venv and restart both services.", CUDA_EXECUTION_FAILED: "CUDA failed its calculation check. Verify the NVIDIA driver and PyTorch build with ai/verify-cuda.py or use CPU.",
  CUDA_UNAVAILABLE: "CUDA is unavailable; select CPU explicitly.", CUSTOM_ARCHITECTURE: "The custom model architecture differs from the selected architecture.", CUSTOM_MAPPING: "The model task or class mapping does not match its trusted manifest.", TARGET_CLASSES_DIFFER: "Target classes differ from the source checkpoint; review validation metrics.", RESUME_DATASET: "The resume checkpoint belongs to a different dataset or architecture.", RESUME_CLASSES: "The dataset class mapping changed since the interrupted run.", RESUME_DEVICE: "Resume requires the original device.", RESUME_EPOCHS: "Resume requires the original epoch count.", SMALL_TRAIN_SET: "The training split has fewer than 100 images; results may vary.", NO_ANNOTATIONS: "The training split has no object annotations.", MISSING_CLASS_ANNOTATIONS: "One or more classes have no training annotations.", IMBALANCED_CLASSES: "Training annotations are imbalanced by more than 5:1 across classes.", NO_TEST_SPLIT: "There is no independent test split; only validation will be reported.", CPU_SLOW: "CPU training may take longer than CUDA training.", GPU_MEMORY_RISK: "Limited GPU memory. Prefer YOLO11n and Low Memory or choose CPU. Smaller images may miss small objects.", DISK_CRITICAL: "Less than 512 MiB of storage is free for checkpoints and logs.", DISK_LOW: "Less than 2 GiB of storage is free; monitor checkpoint space.",
};
/** Keep readiness and codes intact, but never forward free-form engine exception text. */
export function safePreflight(preflight: Preflight): Preflight {
  function convert(values: string[], codes: string[] | undefined, kind: "error" | "warning") {
    return values.map((_value, index) => {
      const code = codes?.[index];
      if (code && Object.hasOwn(messages, code)) {
        if (kind === "error") console.error("AI engine preflight diagnostic", { category: code, kind });
        return messages[code];
      }
      console.error("AI engine preflight diagnostic", { category: "UNCLASSIFIED", kind });
      return kind === "error" ? "A preflight check failed. Review the engine logs and selected inputs." : "A preflight warning was reported. Review the engine logs.";
    });
  }
  return { ...preflight, errors: convert(preflight.errors, preflight.errorCodes, "error"), warnings: convert(preflight.warnings, preflight.warningCodes, "warning"), errorCodes: preflight.errors.map((_value, index) => preflight.errorCodes?.[index] && Object.hasOwn(messages, preflight.errorCodes[index]) ? preflight.errorCodes[index] : "UNKNOWN"), warningCodes: preflight.warnings.map((_value, index) => preflight.warningCodes?.[index] && Object.hasOwn(messages, preflight.warningCodes[index]) ? preflight.warningCodes[index] : "UNKNOWN") };
}
