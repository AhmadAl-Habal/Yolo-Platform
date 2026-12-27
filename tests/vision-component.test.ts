/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
vi.mock("next/image", () => ({ default: ({ src, alt, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => { const { unoptimized: _unused, ...rest } = props; void _unused; return React.createElement("img", { ...rest, src, alt }); } }));
vi.mock("@/components/ui/tooltip", () => ({ Tooltip: ({ children }: { children: React.ReactNode }) => React.createElement("span", null, children) }));
import { VisionStudio } from "@/components/vision-studio";
import { LanguageProvider } from "@/components/language-provider";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe("interactive viewer", () => {
  it("renders translucent class boxes, changes opacity, isolates wheel scrolling, and synchronizes selection", async () => {
    const images = [{ id: "image", name: "example.jpg", src: "/example.jpg", width: 800, height: 400,
      boxes: [{ id: "0:1", classIndex: 0, className: "car", color: "#2563eb", xyxy: [100, 100, 500, 300] as [number, number, number, number], confidence: 0.9 }] }];
    await act(async () => { root.render(React.createElement(VisionStudio, { images, mode: "prediction" })); });
    const rect = container.querySelector("svg[aria-label] rect"); expect(rect?.getAttribute("fill-opacity")).toBe("0.2");
    const slider = container.querySelector('input[aria-label="Box fill opacity"]') as HTMLInputElement;
    expect(slider.value).toBe("20");
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "0"); slider.dispatchEvent(new Event("input", { bubbles: true })); slider.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(rect?.getAttribute("fill-opacity")).toBe("0");
    const canvas = container.querySelector(".touch-none")!;
    const wheel = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100, clientX: 100, clientY: 100 });
    await act(async () => { canvas.dispatchEvent(wheel); }); expect(wheel.defaultPrevented).toBe(true);
    const row = [...container.querySelectorAll("button")].find((button) => button.textContent?.includes("#1 car"));
    expect(row).toBeTruthy(); await act(async () => { row!.click(); });
    expect(row!.getAttribute("aria-pressed")).toBe("true"); expect(container.textContent).toContain("Selected object · car");
    expect(container.querySelector("svg[aria-label] rect")?.getAttribute("stroke-width")).toBe("4");
  });
  it("keeps image coordinates left-to-right while presenting Arabic viewer controls", async () => {
    const image = { id: "image", name: "sample.jpg", src: "/sample.jpg", width: 800, height: 400, boxes: [{ id: "0:1", classIndex: 0, className: "vehicle", color: "#2563eb", xyxy: [100, 100, 500, 300] as [number, number, number, number], confidence: 0.9 }] };
    const Provider = LanguageProvider as React.ComponentType<{ initialLocale: "ar"; children?: React.ReactNode }>;
    await act(async () => { root.render(React.createElement(Provider, { initialLocale: "ar" }, React.createElement(VisionStudio, { images: [image], mode: "prediction" }))); });
    expect(container.querySelector(".touch-none")?.getAttribute("dir")).toBe("ltr");
    expect(container.querySelector('[aria-label="تكبير"]')).toBeTruthy();
    expect(container.textContent).toContain("vehicle");
    expect(container.querySelector("svg[aria-label] rect")?.getAttribute("x")).toBe("100");
  });
});
