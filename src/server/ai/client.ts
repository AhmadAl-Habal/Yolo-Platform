import { baseModelCatalogSchema, engineHealthSchema, engineJobSchema, engineResultSchema, hardwareSchema, engineSystemSchema, inferenceRequestSchema, jobResultSchema, trainingPreflightSchema, trainingRequestSchema } from "@/server/ai/contracts";

const baseUrl = process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000";

export type EngineErrorCode = "CUDA_OUT_OF_MEMORY" | "CPU_ONLY" | "CUDA_EXECUTION_FAILED" | "CUDA_UNAVAILABLE" | "ENGINE_CREDENTIAL_MISSING" | "ENGINE_TIMEOUT" | "ENGINE_UNREACHABLE" | "ENGINE_AUTH_FAILED" | "ENGINE_REQUEST_REJECTED" | "ENGINE_CONFLICT" | "ENGINE_BUSY" | "ENGINE_UPSTREAM_FAILURE" | "ENGINE_INVALID_RESPONSE";

const publicMessages: Record<EngineErrorCode, string> = {
  CUDA_OUT_OF_MEMORY: "GPU memory exhausted. Close other GPU apps. For training, retry with YOLO11n and Low Memory, or choose CPU.",
  CPU_ONLY: "CPU-only PyTorch is installed. To use NVIDIA, install ai/requirements/cuda.txt in ai/.venv and restart both services.",
  CUDA_EXECUTION_FAILED: "CUDA failed its calculation check. Verify the NVIDIA driver and PyTorch build with ai/verify-cuda.py or use CPU.",
  CUDA_UNAVAILABLE: "CUDA is unavailable. Select CPU or check the driver.",
  ENGINE_CREDENTIAL_MISSING: "The AI engine credential is not configured.",
  ENGINE_TIMEOUT: "The AI engine did not respond in time. Check its status and retry.",
  ENGINE_UNREACHABLE: "The AI engine could not be reached. Check that it is running.",
  ENGINE_AUTH_FAILED: "The application could not authenticate with the AI engine. Check the local engine configuration.",
  ENGINE_REQUEST_REJECTED: "The AI engine rejected the request. Check the selected settings and try again.",
  ENGINE_CONFLICT: "The AI engine cannot perform this action in its current state.",
  ENGINE_BUSY: "The AI engine is busy. Try again later.",
  ENGINE_UPSTREAM_FAILURE: "The AI engine reported a failure. Check the engine logs.",
  ENGINE_INVALID_RESPONSE: "The AI engine returned an invalid response. Check compatible versions and engine logs.",
};

/** Only expose recognized categories, including legacy summaries written by this client. */
export function submissionErrorCode(stored: string | null): EngineErrorCode | null {
  if (!stored) return null;
  const [code] = stored.split(":", 1);
  if (Object.hasOwn(publicMessages, code)) return code as EngineErrorCode;
  return (Object.keys(publicMessages) as EngineErrorCode[]).find((key) => publicMessages[key] === stored) ?? null;
}

export class EngineError extends Error {
  constructor(public readonly code: EngineErrorCode, public readonly upstreamStatus?: number) {
    super(publicMessages[code]);
    this.name = "EngineError";
  }
}

/** Only bounded categories/statuses are logged or returned; engine bodies and credentials may contain secrets. */
function engineFailure(code: EngineErrorCode, operation: string, upstreamStatus?: number): EngineError {
  if (operation !== "status") console.error("AI engine request failed", { code, operation, ...(upstreamStatus === undefined ? {} : { upstreamStatus }) });
  return new EngineError(code, upstreamStatus);
}

export function engineErrorResponse(error: EngineError): { code: EngineErrorCode; error: string } {
  return { code: error.code, error: error.message };
}

export function engineErrorStatus(error: EngineError): number {
  switch (error.code) {
    case "ENGINE_CREDENTIAL_MISSING": case "ENGINE_UNREACHABLE": case "ENGINE_BUSY": return 503;
    case "ENGINE_TIMEOUT": return 504;
    case "ENGINE_REQUEST_REJECTED": return 422;
    case "ENGINE_CONFLICT": return 409;
    default: return 502;
  }
}

async function request<T>(path: string, schema: { parse(value: unknown): T }, init?: RequestInit, timeout = 10000): Promise<T> {
  const token = process.env.AI_ENGINE_TOKEN;
  const operation = path.startsWith("/base-models") ? "base-models" : path.startsWith("/training") ? "training" : path.startsWith("/inference") ? "inference" : path.startsWith("/identifier") ? "identifier" : path.startsWith("/datasets") ? "datasets" : path.startsWith("/models") ? "models" : path.startsWith("/jobs") ? "jobs" : "status";
  if (!token || token.length < 32) throw engineFailure("ENGINE_CREDENTIAL_MISSING", operation);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    let response: Response;
    try { response = await fetch(`${baseUrl}${path}`, { ...init, signal: controller.signal, cache: "no-store", headers: { "content-type": "application/json", "x-localvision-token": token, ...(init?.headers ?? {}) } }); }
    catch { throw engineFailure(controller.signal.aborted ? "ENGINE_TIMEOUT" : "ENGINE_UNREACHABLE", operation); }
    if (!response.ok) {
      const code: EngineErrorCode = response.status === 401 || response.status === 403 ? "ENGINE_AUTH_FAILED" : response.status === 409 ? "ENGINE_CONFLICT" : response.status === 429 ? "ENGINE_BUSY" : response.status >= 400 && response.status < 500 ? "ENGINE_REQUEST_REJECTED" : "ENGINE_UPSTREAM_FAILURE";
      throw engineFailure(code, operation, response.status);
    }
    try { return schema.parse(await response.json()); }
    catch { throw engineFailure(controller.signal.aborted ? "ENGINE_TIMEOUT" : "ENGINE_INVALID_RESPONSE", operation, response.status); }
  } finally { clearTimeout(timer); }
}

export const aiEngine = {
  async health() { try { return await request("/health", engineHealthSchema, undefined, 2500); } catch { return { status: "unavailable" as const, version: "Unavailable", apiVersion: "Unavailable" }; } },
  hardware: () => request("/hardware", hardwareSchema, undefined, 22000),
  retryOcr: (imageKey: string, box: number[]) => request("/identifier/ocr", engineResultSchema, { method: "POST", body: JSON.stringify({ imageKey, box }) }, 30000),
  systemInfo: () => request("/system", engineSystemSchema, undefined, 22000),
  validateDataset: (datasetKey: string) => request("/datasets/validate", engineResultSchema, { method: "POST", body: JSON.stringify({ datasetKey }) }, 30000),
  validateModel: (modelKey: string) => request("/models/validate", engineResultSchema, { method: "POST", body: JSON.stringify({ modelKey }) }, 120000),
  baseModels: () => request("/base-models", baseModelCatalogSchema, undefined, 30000),
  installBaseModel: (id: string) => request(`/base-models/${encodeURIComponent(id)}/install`, engineResultSchema, { method: "POST" }, 30000),
  cancelBaseModel: (id: string) => request(`/base-models/${encodeURIComponent(id)}/cancel`, engineResultSchema, { method: "POST" }, 30000),
  removeBaseModel: (id: string) => request(`/base-models/${encodeURIComponent(id)}`, engineResultSchema, { method: "DELETE" }, 30000),
  trainingPreflight: (input: unknown) => request("/training/preflight", trainingPreflightSchema, { method: "POST", body: JSON.stringify(trainingRequestSchema.parse(input)) }, 120000),
  submitTraining: (input: unknown) => request("/training/jobs", engineJobSchema, { method: "POST", body: JSON.stringify(trainingRequestSchema.parse(input)) }, 30000),
  submitInference: (input: unknown) => request("/inference/jobs", engineJobSchema, { method: "POST", body: JSON.stringify(inferenceRequestSchema.parse(input)) }, 30000),
  getJob: (id: string) => request(`/jobs/${encodeURIComponent(id)}`, engineJobSchema),
  getResults: (id: string) => request(`/jobs/${encodeURIComponent(id)}/results`, jobResultSchema, undefined, 30000),
  cancelJob: (id: string) => request(`/jobs/${encodeURIComponent(id)}/cancel`, engineJobSchema, { method: "POST" }),
};
