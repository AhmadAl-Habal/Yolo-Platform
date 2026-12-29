// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import { LanguageProvider } from "@/components/language-provider";
import { ProjectEditor } from "@/components/project-editor";
import { featureKeys } from "@/components/optional-features";
import { ImageOrganizer } from "@/components/image-organizer";

it("renders the project failure in Arabic and keeps entered values", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ code: "PROJECT_DUPLICATE", error: "fixture-secret C:\\private\\file" }) })));
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><ProjectEditor project={{ id: "p", name: "Fictional project", description: null, domainLabel: null, status: "ACTIVE" }} dependencies={{}}/></LanguageProvider>));
  await act(async () => element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(element.textContent).toContain("معرّف المشروع مستخدم بالفعل");
  expect(element.textContent).not.toContain("fixture-secret");
  expect(element.querySelector("input")?.value).toBe("Fictional project");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});

it("renders a coded source failure in Arabic without raw response text", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ code: "SOURCE_NOT_FOUND", error: "fixture-secret /private/path" }) })));
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => root.render(<LanguageProvider initialLocale="ar"><ImageOrganizer sources={[{ id: "s", name: "Fictional source", project: "Project", description: null, archived: false, images: 0 }]} batches={[]}/></LanguageProvider>));
  await act(async () => element.querySelector("button")!.click());
  expect(element.textContent).not.toContain("Fictional source");
  localStorage.setItem(featureKeys.sources, "on");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: featureKeys.sources })); });
  const save = [...element.querySelectorAll("button")].find((button) => button.textContent?.trim() === "حفظ")!;
  await act(async () => save.click());
  expect(element.textContent).toContain("لم يُعثر على المصدر");
  expect(element.textContent).not.toContain("fixture-secret");
  expect(element.textContent).toContain("Fictional source");
  localStorage.removeItem(featureKeys.sources);
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});
