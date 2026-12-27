// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("next/image", () => ({ default: () => null }));
import { LanguageProvider } from "@/components/language-provider";
import { CatalogForm } from "@/components/catalog-form";
import { ClassBrowser } from "@/components/class-browser";
import { JobHistory } from "@/components/job-history";
import { ImageLibraryGallery } from "@/components/image-library-gallery";
import { ThemeToggle } from "@/components/theme-toggle";

describe("Arabic route controls", () => {
  it("renders shared forms, class filters, history, gallery and theme control in Arabic", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><CatalogForm kind="class" projects={[]}/><ClassBrowser items={[]}/><JobHistory title="Training" items={[]}/><ImageLibraryGallery images={[]}/><ThemeToggle/></LanguageProvider>));
    expect(element.textContent).toContain("إنشاء فئة");
    expect(element.querySelector('[aria-label="البحث عن الفئات"]')).not.toBeNull();
    expect(element.textContent).toContain("سجل التدريب");
    expect(element.textContent).toContain("معرض الصور");
    expect(element.querySelector('[aria-label="تبديل المظهر"]')).not.toBeNull();
    expect(document.documentElement.dir).toBe("rtl");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
});
