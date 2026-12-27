// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/language-provider";
import { KnowledgeManager } from "@/components/knowledge-manager";

it("shows the localized confirmation after a mocked class association", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const data = { fields: [], records: [], total: 0, page: 1, pageSize: 20, classes: [{ id: "c", displayName: "forklift", active: true, color: "#123456" }], associations: [], recordChoices: [{ id: "r", name: "Fictional record" }] };
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => ({ ok: true, json: async () => init?.method === "POST" ? { ok: true } : data })));
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => { root.render(<LanguageProvider initialLocale="ar"><KnowledgeManager projects={[{ id: "p", name: "Fictional project" }]}/></LanguageProvider>); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
  const tab = [...element.querySelectorAll("button")].find((button) => button.textContent === "روابط الفئات")!;
  await act(async () => tab.click());
  const select = element.querySelector('select[aria-label^="السجل الخاص بالفئة"]') as HTMLSelectElement;
  await act(async () => { select.value = "r"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(element.textContent).toContain("تم حفظ التغييرات.");
  expect(element.textContent).toContain("forklift");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});

it("shows a coded Arabic authorization error without server detail", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ code: "AUTH_REQUIRED", error: "fixture-secret /private/path" }) })));
  const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
  await act(async () => { root.render(<LanguageProvider initialLocale="ar"><KnowledgeManager projects={[{ id: "p", name: "Fictional project" }]}/></LanguageProvider>); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
  expect(element.textContent).toContain("سجّل الدخول");
  expect(element.textContent).not.toContain("fixture-secret");
  act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
});
