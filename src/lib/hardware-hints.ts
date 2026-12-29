import type { MessageKey } from "@/lib/i18n";

export function cudaHint(issue?: string | null): MessageKey {
  if (issue === "CPU_ONLY") return "cpuOnlyBuild";
  if (issue === "CUDA_OUT_OF_MEMORY") return "cudaMemoryFull";
  return issue ? "cudaCheckFailed" : "predictionCudaUnavailable";
}

export function ocrHint(issue: string): MessageKey {
  if (issue === "TESSERACT_MISSING") return "ocrTesseractMissing";
  if (issue === "RAPIDOCR_MISSING") return "ocrRapidMissing";
  return "ocrConfigInvalid";
}
