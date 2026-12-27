// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
import { LanguageProvider } from "@/components/language-provider";
import { ModelRegistry } from "@/components/model-registry";

it("shows a localized package export error without exposing server detail", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ code: "MODEL_EXPORT_UNTRUSTED", error: "fixture technical detail" }) })));
  const model = { id: "m", project: "Fictional project", name: "Owner model", version: "1", architecture: "yolo11n", classes: ["vehicle"], status: "VALIDATED", archived: false, description: null, tags: [], createdAt: "2026-01-01", trainingAt: null, trainingJobId: null, dataset: null, epochs: null, size: null, precision: null, recall: null, map50: null, map95: null, provenance: "local", experiment: {}, readiness: "READY", ready: true };
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><ModelRegistry items={[model]} projects={[]}/></LanguageProvider>));
  const link = element.querySelector('a[href="/api/models/m/package"]')!;
  await act(async () => link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
  expect(element.querySelector('[role="alert"]')?.textContent).toContain("نقاط الحفظ المحلية الموثوقة");
  expect(element.textContent).not.toContain("fixture technical detail");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});

it("downloads a successful small package response", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob(["fictional archive"]) })));
  const create = vi.fn(() => "blob:fixture"); const revoke = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const model = { id: "m", project: "Fictional project", name: "Owner model", version: "1", architecture: "yolo11n", classes: [], status: "VALIDATED", archived: false, description: null, tags: [], createdAt: "2026-01-01", trainingAt: null, trainingJobId: null, dataset: null, epochs: null, size: null, precision: null, recall: null, map50: null, map95: null, provenance: "local", experiment: {}, readiness: "READY", ready: true };
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => root.render(<LanguageProvider initialLocale="en"><ModelRegistry items={[model]} projects={[]}/></LanguageProvider>));
  await act(async () => element.querySelector('a[href="/api/models/m/package"]')!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
  expect(create).toHaveBeenCalledOnce(); expect(click).toHaveBeenCalledOnce();
  act(() => root.unmount()); element.remove(); click.mockRestore(); vi.unstubAllGlobals();
});
