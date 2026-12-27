/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { KnowledgeManager } from "@/components/knowledge-manager";
let root: Root, container: HTMLDivElement;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const findButton = (text: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === text)!;

describe("knowledge import preview", () => {
  it("resets the native picker and ignores late file reads from another project", async () => {
    const data = { fields: [], records: [], total: 0, page: 1, pageSize: 20, classes: [], associations: [], recordChoices: [] };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => data })));
    await act(async () => root.render(React.createElement(KnowledgeManager, { projects: [{ id: "a", name: "A" }, { id: "b", name: "B" }] })));
    await act(async () => findButton("Import / Export").click());
    const file = container.querySelector('input[type="file"]')!;
    let finish!: (value: string) => void;
    const pending = new Promise<string>((resolve) => { finish = resolve; });
    Object.defineProperty(file, "files", { value: [{ text: () => pending }] });
    await act(async () => { file.dispatchEvent(new Event("change", { bubbles: true })); });
    const project = container.querySelector("select")!;
    await act(async () => { project.value = "b"; project.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { finish("name,identifier\nExample,QA-101"); await pending; });
    expect(container.querySelector('input[type="file"]')).not.toBe(file);
    expect(findButton("Preview")).toBeUndefined();
  });

  it("requires a new preview after changing a column mapping", async () => {
    const data = { fields: [], records: [], total: 0, page: 1, pageSize: 20, classes: [], associations: [], recordChoices: [] };
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => ({ ok: true, json: async () => init?.method === "POST" ? { preview: [], validCount: 1, invalidCount: 0 } : data })));
    await act(async () => { root.render(React.createElement(KnowledgeManager, { projects: [{ id: "p", name: "Project" }] })); await new Promise((resolve) => setTimeout(resolve, 10)); });
    await act(async () => findButton("Import / Export").click());
    const file = container.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(file, "files", { configurable: true, value: [{ text: async () => "name,identifier\nDemo,ABC" }] });
    await act(async () => { file.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => findButton("Preview").click());
    expect(findButton("Import 1 record").disabled).toBe(false);
    const selects = [...container.querySelectorAll("select")];
    const mapping = selects.find((select) => [...select.options].some((option) => option.value === "identifier") && select.value === "identifier")!;
    await act(async () => { mapping.value = ""; mapping.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(findButton("Import  records").disabled).toBe(true);
  });
  it("does not allow the file or mapping to change while preview validation is in flight", async () => {
    const data = { fields: [], records: [], total: 0, page: 1, pageSize: 20, classes: [], associations: [], recordChoices: [] };
    let finish!: (value: { ok: boolean; json: () => Promise<unknown> }) => void;
    const pending = new Promise<{ ok: boolean; json: () => Promise<unknown> }>((resolve) => { finish = resolve; });
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => init?.method === "POST" ? pending : { ok: true, json: async () => data }));
    await act(async () => { root.render(React.createElement(KnowledgeManager, { projects: [{ id: "p", name: "Project" }] })); await new Promise((resolve) => setTimeout(resolve, 10)); });
    await act(async () => findButton("Import / Export").click());
    const file = container.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(file, "files", { configurable: true, value: [{ text: async () => "name,identifier\nDemo,ABC" }] });
    await act(async () => { file.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => { findButton("Preview").click(); });
    expect(file.disabled).toBe(true);
    expect([...container.querySelectorAll("select")].filter((select) => [...select.options].some((option) => option.value === "identifier")).every((select) => select.disabled)).toBe(true);
    await act(async () => { finish({ ok: true, json: async () => ({ preview: [], validCount: 1, invalidCount: 0 }) }); await pending; });
    expect(file.disabled).toBe(false);
  });
});
