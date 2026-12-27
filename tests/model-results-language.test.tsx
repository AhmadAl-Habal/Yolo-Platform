// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/vision-studio", () => ({ VisionStudio: () => <div data-testid="vision-viewer"/> }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));
import { LanguageProvider } from "@/components/language-provider";
import { ModelRegistry } from "@/components/model-registry";
import { ResultsList } from "@/components/results-list";
import { ResultViewer } from "@/components/result-viewer";
import { SignOutButton } from "@/components/sign-out-button";

it("uses singular labels for one saved result without rounding or changing the counts", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div");
  const root = createRoot(element);
  const item = { id: "r", name: "QA", storedName: "QA", modelMetadata: null, project: "QA", model: "Fixture", state: "COMPLETED", archived: false,
    createdAt: "2026-12-27T09:00:00Z", detections: 1, images: 1, duration: 2, classes: ["vehicle"] };
  await act(async () => root.render(<LanguageProvider initialLocale="en"><ResultsList items={[item]}/></LanguageProvider>));
  expect(element.textContent).toContain("1 image · 1 detection ·");
  expect(element.textContent).toContain("1 result · Page 1");
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("renders Arabic registry and results empty states and preserves class labels", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  const predictions = { images: [{ imageId: "i", width: 100, height: 100, processingMilliseconds: 25, detections: [{ classIndex: 0, className: "forklift", confidence: 0.9, boxPixelsXYXY: [1, 2, 20, 30] }] }] };
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><ModelRegistry items={[]} projects={[]}/><ResultsList items={[]}/><ResultViewer jobId="fixture" predictions={predictions} imageInfo={{ i: { fileName: "owner-file.png" } }} knowledge={null} classColors={{ forklift: "#123456" }}/></LanguageProvider>));
  expect(element.textContent).toContain("لا توجد نماذج تطابق عوامل التصفية");
  expect(element.textContent).toContain("لا توجد نتائج محفوظة تطابق عوامل التصفية");
  expect(element.textContent).toContain("forklift");
  expect(element.querySelector('[data-testid="vision-viewer"]')).not.toBeNull();
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});

it("localizes sign-out and known experiment metadata without translating model data", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  const model = { id:"m", project:"Owner project", name:"Owner model", version:"1", architecture:"yolo11n", classes:["vehicle"], status:"VALIDATED", archived:false, description:null, tags:[], createdAt:"2026-12-24T00:00:00.000Z", trainingAt:null, trainingJobId:null, dataset:null, epochs:50, size:null, precision:null, recall:null, map50:null, map95:null, provenance:"imported completed experiment", provenanceCode:"imported-completed-experiment", experiment:{initializationMode:"pretrained"}, readiness:"Ready for inference", ready:true };
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><SignOutButton/><ModelRegistry items={[model]} projects={[]}/></LanguageProvider>));
  expect(element.textContent).toContain("تسجيل الخروج");
  expect(element.textContent).toContain("تجربة مكتملة مستوردة");
  expect(element.textContent).toContain("الأوزان الرسمية المدربة مسبقًا");
  expect(element.textContent).toContain("Owner model"); expect(element.textContent).toContain("vehicle");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});
