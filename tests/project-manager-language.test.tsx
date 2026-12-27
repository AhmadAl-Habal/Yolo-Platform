// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
import { LanguageProvider } from "@/components/language-provider";
import { ProjectManager } from "@/components/project-manager";

describe("project creation language", () => {
  it("uses count labels for datasets and registered models", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div");
    const root = createRoot(element);
    const project = { id: "qa", name: "QA", slug: "qa", status: "ACTIVE", counts: { datasets: 1, models: 2, images: 16, trainingJobs: 2, analysisJobs: 7 } };
    await act(async () => root.render(<LanguageProvider initialLocale="en"><ProjectManager initialProjects={[project]}/></LanguageProvider>));
    expect(element.textContent).toContain("1 dataset · 2 registered models · 16 images");
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it("localizes duplicate identifiers and retains an Arabic project name", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ code: "DUPLICATE_SLUG", error: "duplicate", fields: { slug: "duplicate" } }) })));
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><ProjectManager initialProjects={[]}/></LanguageProvider>));
    const form = element.querySelector("form")!, input = form.querySelector("input")!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "مشروع تجريبي"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(element.textContent).toContain("هذا المعرّف مستخدم بالفعل"); expect(input.value).toBe("مشروع تجريبي");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
