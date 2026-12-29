import { afterEach, describe, expect, it, vi } from "vitest";
import { safeBaseModel, safeBaseModelAction } from "@/server/ai/safe-base-model";
import { publicJobError } from "@/server/ai/public-job-error";
import { safePreflight } from "@/server/ai/safe-preflight";
import { aiEngine, submissionErrorCode, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { translate } from "@/lib/i18n";

const originalToken = process.env.AI_ENGINE_TOKEN;
afterEach(() => { if (originalToken === undefined) delete process.env.AI_ENGINE_TOKEN; else process.env.AI_ENGINE_TOKEN = originalToken; vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("AI engine failures", () => {
  it("keeps actionable memory failures in both job views without exposing worker details", () => {
    const code = "CUDA_OUT_OF_MEMORY";
    expect(publicJobError(code)).toBe(code);
    expect(submissionErrorCode(code)).toBe(code);
    expect(publicJobError("CUDA_OUT_OF_MEMORY /private")).not.toContain("/private");
    const key = jobErrorMessageKey(code)!;
    expect(translate("en", key)).toContain("Low Memory");
    expect(translate("ar", key)).toContain("ذاكرة");
  });
  it("removes unstructured base-model error data", () => {
    const value = safeBaseModel({ state: "failed", error: "SECRET /private/path", note: "SECRET", name: "YOLO" });
    const action = safeBaseModelAction({ state: "failed", error: "SECRET", arbitrary: "SECRET" });
    expect(JSON.stringify([value, action])).not.toContain("SECRET"); expect(value.state).toBe("failed"); expect(action.state).toBe("failed");
  });
  it("does not expose unstructured preflight diagnostics", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const value = safePreflight({ ready: false, errors: ["SECRET /private/path", "CUDA secret"], errorCodes: ["UNKNOWN", "CUDA_UNAVAILABLE"], warnings: ["SECRET warning"], dataset: { names: ["owner class"], imageCounts: {}, annotationCounts: {}, normalizedYamlAvailable: false }, hardware: { device: "cpu", freeBytes: 1 } });
    expect(value.ready).toBe(false); expect(value.errorCodes).toEqual(["UNKNOWN", "CUDA_UNAVAILABLE"]); expect(value.warningCodes).toEqual(["UNKNOWN"]); expect(JSON.stringify(value)).not.toMatch(/SECRET|private\/path/); expect(value.dataset.names).toEqual(["owner class"]);
  });
  it("classifies missing credentials without making a request", async () => {
    delete process.env.AI_ENGINE_TOKEN; const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher); vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(aiEngine.baseModels()).rejects.toMatchObject({ code: "ENGINE_CREDENTIAL_MISSING" }); expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([[401, "ENGINE_AUTH_FAILED", 502], [400, "ENGINE_REQUEST_REJECTED", 422], [409, "ENGINE_CONFLICT", 409], [429, "ENGINE_BUSY", 503], [500, "ENGINE_UPSTREAM_FAILURE", 502]] as const)("maps upstream %s safely", async (status, code, expectedStatus) => {
    process.env.AI_ENGINE_TOKEN = "fictional-secret-that-is-at-least-32-characters";
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "PRIVATE_ENGINE_SECRET /private/path" }), { status })));
    const error = await aiEngine.baseModels().catch((failure) => failure) as EngineError;
    expect(error).toBeInstanceOf(EngineError); expect(error.code).toBe(code); expect(engineErrorStatus(error)).toBe(expectedStatus);
    expect(JSON.stringify(engineErrorResponse(error))).not.toMatch(/PRIVATE_ENGINE_SECRET|private\/path|fictional-secret/);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/PRIVATE_ENGINE_SECRET|private\/path|fictional-secret/);
    const key = jobErrorMessageKey(code); expect(key).not.toBeNull(); expect(translate("ar", key!)).not.toBe(translate("en", key!));
  });
  it("distinguishes unreachable engine and invalid response", async () => {
    process.env.AI_ENGINE_TOKEN = "fictional-secret-that-is-at-least-32-characters"; vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("secret network detail")));
    await expect(aiEngine.baseModels()).rejects.toMatchObject({ code: "ENGINE_UNREACHABLE" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not json", { status: 200 })));
    await expect(aiEngine.baseModels()).rejects.toMatchObject({ code: "ENGINE_INVALID_RESPONSE" });
  });
  it("classifies an aborted request as a timeout", async () => {
    process.env.AI_ENGINE_TOKEN = "fictional-secret-that-is-at-least-32-characters"; vi.spyOn(console, "error").mockImplementation(() => {}); vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url, options: RequestInit) => new Promise((_resolve, reject) => options.signal?.addEventListener("abort", () => reject(new Error("aborted"))))));
    const result = aiEngine.baseModels().catch((error) => error); await vi.advanceTimersByTimeAsync(30000);
    expect((await result as EngineError).code).toBe("ENGINE_TIMEOUT");
  });
});
