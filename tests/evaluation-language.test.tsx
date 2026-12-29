// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("next/image", () => ({ default: () => null }));
import { featureKeys } from "@/components/optional-features";
import { LanguageProvider } from "@/components/language-provider";
import { EvaluationDashboard } from "@/components/evaluation-dashboard";
import type { EvaluationModel } from "@/lib/evaluation-data";

describe("evaluation language", () => {
  it("renders Arabic tabs and preserves model and project names", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    const model: EvaluationModel = { id: "m", name: "Owner Model", storedName: "Owner Model", version: "1", projectName: "Owner Project", datasetName: "Dataset X", datasetVersionId: null, architecture: "YOLO11n", status: "VALIDATED", modelCreatedAt: "2026-01-01", trainingStartedAt: null, epochsCompleted: null, configuredEpochs: null, durationSeconds: null, configuration: { lr0: "Auto selected 0.01" }, autoConfig: { lr0: "0.01" }, artifactKey: null, runKey: null, provenance: {}, classColors: {}, validation: null, test: null, trainingPlot: { title: "Saved training curves", url: "/fixture.png", kind: "training", split: "training" }, confusionPlot: null, precisionRecallPlot: null };
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><EvaluationDashboard models={[model]}/></LanguageProvider>));
    expect(element.querySelector('[aria-label="أقسام التقييم"]')).not.toBeNull();
    expect(element.textContent).toContain("مقارنة النماذج");
    expect(element.textContent).toContain("Owner Model");
    expect(element.textContent).toContain("Owner Project");
    expect(element.textContent).toContain("اختير تلقائيًا");
    expect(element.textContent).toContain("0.01");
    expect(element.textContent).not.toContain("Auto selected");
    expect(element.textContent).not.toContain("منحنيات التدريب المحفوظة");
    localStorage.setItem(featureKeys.artifacts, "on");
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: featureKeys.artifacts })); });
    expect(element.textContent).toContain("منحنيات التدريب المحفوظة");
    expect(element.querySelector("a[download='results.png']")).toBeNull();
    const tabs = element.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    for (const [start, key, target] of [[0, "ArrowLeft", 1], [1, "End", tabs.length - 1], [tabs.length - 1, "Home", 0]] as const) {
      act(() => { tabs[start].dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });
      expect(document.activeElement).toBe(tabs[target]);
      expect(tabs[target].getAttribute("aria-selected")).toBe("true");
    }
    localStorage.removeItem(featureKeys.artifacts);
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
