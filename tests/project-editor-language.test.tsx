// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import { LanguageProvider } from "@/components/language-provider";
import { ProjectEditor } from "@/components/project-editor";

describe("project settings language", () => {
  it("renders translated controls without changing the stored project name", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><ProjectEditor project={{ id: "p", name: "Owner Project", description: null, domainLabel: null, status: "ACTIVE" }} dependencies={{ models: 1 }}/></LanguageProvider>));
    expect(element.textContent).toContain("إعدادات المشروع"); expect(element.textContent).toContain("حذف المشروع الفارغ");
    expect((element.querySelector("input") as HTMLInputElement).value).toBe("Owner Project");
    const deleteButton = [...element.querySelectorAll("button")].find((button) => button.textContent === "حذف المشروع الفارغ")!;
    expect(deleteButton.disabled).toBe(true); expect(deleteButton.className).toContain("bg-red-600");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
