// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@/components/ui/tooltip", () => ({ Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
import { LanguageProvider } from "@/components/language-provider";
import { AdvancedTrainingStudio } from "@/components/advanced-training-studio";
import { preflightMessage } from "@/lib/training-preflight-copy";
import { trainingPreflightSchema } from "@/server/ai/contracts";
import { readFileSync } from "node:fs";

const engineReady = { health: { status: "ready" }, hardware: { devices: [{ type: "cpu", name: "CPU", available: true }] } };

async function fillName(element: HTMLElement) {
  const name = element.querySelector("input[required]")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "QA training");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function startButton(element: HTMLElement) {
  return [...element.querySelectorAll("button")].find(button => ["بدء التدريب", "Start training", "Start Training"].includes(button.textContent!))!;
}

describe("localized training preflight", () => {
  it("preserves codes in the engine contract and falls back for unknown diagnostics", () => {
    const parsed = trainingPreflightSchema.parse({ ready: false, errors: ["No annotations"], warnings: [], errorCodes: ["NO_ANNOTATIONS"], warningCodes: [], dataset: { names: ["vehicle"], imageCounts: {}, annotationCounts: {}, normalizedYamlAvailable: false }, hardware: { device: "cpu", freeBytes: 1 } });
    expect(parsed.errorCodes).toEqual(["NO_ANNOTATIONS"]);
    expect(preflightMessage("ar", parsed.errorCodes?.[0], parsed.errors[0])).toContain("تسميات");
    expect(preflightMessage("ar", "UNKNOWN", "original diagnostic")).toContain("سجلات المحرك");
    expect(preflightMessage("ar", "LEGACY", "original diagnostic")).toBe("original diagnostic");
  });
  it("covers each known code emitted by the engine", () => {
    const source = readFileSync("ai/src/localvision_ai/api.py", "utf8");
    const codes = [...new Set([...source.matchAll(/add_(?:error|warning)\("([A-Z_]+)"/g)].map((match) => match[1]))];
    expect(codes.length).toBeGreaterThan(15);
    for (const code of codes.filter((item) => item !== "UNKNOWN")) expect(preflightMessage("ar", code, "fallback")).not.toBe("fallback");
  });
  it("renders a classified engine failure in Arabic", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url === "/api/engine/status"
      ? Response.json(engineReady)
      : url === "/api/base-models"
      ? { ok: true, json: async () => ({ models: [] }) }
      : { ok: false, json: async () => ({ code: "ENGINE_TIMEOUT", error: "The AI engine did not respond in time." }) }));
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><AdvancedTrainingStudio projects={[{ id: "p", name: "Owner project" }]} datasets={[{ id: "d", projectId: "p", label: "Dataset" }]} models={[]} interrupted={[]} initialDatasetVersionId="d"/></LanguageProvider>));
    await fillName(element);
    const button = startButton(element);
    expect(button.disabled).toBe(false);
    await act(async () => button.click());
    expect(element.textContent).toContain("لم يستجب محرك الذكاء الاصطناعي في الوقت المحدد");
    expect(element.textContent).not.toContain("The AI engine did not respond in time.");
    expect(element.textContent).toContain("Owner project");
    const mode = element.querySelector<HTMLOptionElement>('option[value="Low Memory"]')!.parentElement as HTMLSelectElement;
    await act(async () => { mode.value = "Low Memory"; mode.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(element.textContent).not.toContain("لم يستجب محرك الذكاء الاصطناعي في الوقت المحدد");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("shows Arabic summaries and keeps real diagnostics visible", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => url === "/api/engine/status" ? engineReady : url === "/api/base-models" ? { models: [] } : { ready: false, errors: ["Fixture error"], warnings: ["Fixture warning"], dataset: { names: ["vehicle"], imageCounts: { train: 12, val: 3 }, annotationCounts: {}, normalizedYamlAvailable: true }, hardware: { device: "cpu", freeBytes: 100 } } })));
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><AdvancedTrainingStudio projects={[{ id: "p", name: "Owner project" }]} datasets={[{ id: "d", projectId: "p", label: "Dataset" }]} models={[]} interrupted={[]} initialDatasetVersionId="d"/></LanguageProvider>));
    await fillName(element);
    const button = startButton(element);
    expect(button.disabled).toBe(false);
    await act(async () => button.click());
    expect(element.textContent).toContain("أخطاء الفحص المسبق"); expect(element.textContent).toContain("تحذيرات الفحص المسبق");
    expect(element.textContent).toContain("Fixture error"); expect(element.textContent).toContain("Fixture warning");
    expect([...element.querySelectorAll("details")].filter((item) => item.textContent?.includes("Fixture")).every((item) => item.open)).toBe(true);
    expect(element.textContent).toContain("Owner project");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
