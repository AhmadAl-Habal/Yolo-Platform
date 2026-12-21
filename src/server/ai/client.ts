import { engineHealthSchema, engineJobSchema, engineResultSchema, hardwareSchema, inferenceRequestSchema, jobResultSchema, trainingRequestSchema } from "@/server/ai/contracts";

const baseUrl = process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, schema: { parse(value: unknown): T }, init?: RequestInit, timeout = 10000): Promise<T> {
  const token = process.env.AI_ENGINE_TOKEN;
  if (!token || token.length < 32) throw new Error("AI engine credential is not configured.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${baseUrl}${path}`, { ...init, signal: controller.signal, cache: "no-store", headers: { "content-type": "application/json", "x-localvision-token": token, ...(init?.headers ?? {}) } });
    if (!response.ok) { const detail = await response.json().catch(() => ({})); throw new Error(typeof detail.detail === "string" ? detail.detail : `Engine returned ${response.status}.`); }
    return schema.parse(await response.json());
  } finally { clearTimeout(timer); }
}

export const aiEngine = {
  async health() { try { return await request("/health", engineHealthSchema, undefined, 2500); } catch { return { status: "unavailable" as const, version: "Unavailable", apiVersion: "Unavailable" }; } },
  hardware: () => request("/hardware", hardwareSchema, undefined, 10000),
  validateDataset: (datasetKey: string) => request("/datasets/validate", engineResultSchema, { method: "POST", body: JSON.stringify({ datasetKey }) }, 30000),
  validateModel: (modelKey: string) => request("/models/validate", engineResultSchema, { method: "POST", body: JSON.stringify({ modelKey }) }, 30000),
  submitTraining: (input: unknown) => request("/training/jobs", engineJobSchema, { method: "POST", body: JSON.stringify(trainingRequestSchema.parse(input)) }, 30000),
  submitInference: (input: unknown) => request("/inference/jobs", engineJobSchema, { method: "POST", body: JSON.stringify(inferenceRequestSchema.parse(input)) }, 30000),
  getJob: (id: string) => request(`/jobs/${encodeURIComponent(id)}`, engineJobSchema),
  getResults: (id: string) => request(`/jobs/${encodeURIComponent(id)}/results`, jobResultSchema, undefined, 30000),
  cancelJob: (id: string) => request(`/jobs/${encodeURIComponent(id)}/cancel`, engineJobSchema, { method: "POST" }),
};
