/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
vi.mock("@/components/vision-studio", () => ({ VisionStudio: () => React.createElement("div", null, "Viewer") }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/ui/file-dropzone", () => ({ FileDropzone: () => React.createElement("input", { name: "archive", type: "hidden", value: "test.zip", readOnly: true }) }));
vi.mock("@/lib/upload", () => ({ uploadFormData: vi.fn(async () => ({ ok: false, body: { error: "Invalid archive" } })) }));
import { ConfirmAction } from "@/components/ui/confirm-action";
import { DatasetExplorer } from "@/components/dataset-explorer";
import { DatasetImporter } from "@/components/dataset-importer";
let root: Root, container: HTMLDivElement;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const button = (text: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === text)!;

describe("shared dialogs and dataset workflow", () => {
  it("keeps destructive styling for a translated delete action", async () => {
    await act(async () => root.render(React.createElement(ConfirmAction, { label: "حذف", destructive: true, title: "حذف؟", description: "تأكيد", onConfirm: async () => {} })));
    expect(button("حذف").className).toContain("bg-red-600");
  });
  it("keeps failed confirmation open, focuses cancel and supports Escape", async () => {
    await act(async () => root.render(React.createElement(ConfirmAction, { label: "Validate checkpoint", title: "Validate?", description: "Confirm trust", onConfirm: async () => { throw new Error("Checksum differs"); } })));
    const trigger = button("Validate checkpoint"); expect(trigger.className).not.toContain("bg-red-600");
    await act(async () => trigger.click()); expect(document.activeElement).toBe(button("Cancel"));
    const modal = container.querySelector('[role="alertdialog"]')!;
    await act(async () => (modal.querySelectorAll("button")[1] as HTMLButtonElement).click());
    expect(modal.textContent).toContain("Checksum differs"); expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(container.querySelector('[role="alertdialog"]')).toBeNull(); expect(document.activeElement).toBe(trigger);
  });
  it("does not get stuck loading when the current dataset split is clicked again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ images: [], total: 0, page: 1, pageSize: 20 }) })));
    await act(async () => root.render(React.createElement(DatasetExplorer, { versionId: "dataset", classNames: [], counts: { train: 0 } })));
    expect(container.textContent).toContain("No images match");
    await act(async () => button("Train (0)").click());
    expect(container.textContent).not.toContain("Loading dataset images"); expect(container.textContent).toContain("No images match");
  });
  it("retries a failed dataset explorer request", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Split unavailable" }) }).mockResolvedValueOnce({ ok: true, json: async () => ({ images: [], total: 0, page: 1, pageSize: 20 }) });
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(React.createElement(DatasetExplorer, { versionId: "dataset", classNames: [], counts: {} })));
    expect(container.textContent).toContain("Split unavailable");
    await act(async () => button("Try again").click());
    expect(container.textContent).toContain("No images match"); expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("preserves entered dataset details after an import failure", async () => {
    await act(async () => root.render(React.createElement(DatasetImporter, { projects: [{ id: "p", name: "Project" }], initialProjectId: "p" })));
    const input = container.querySelector('input[name="name"]') as HTMLInputElement;
    await act(async () => { input.value = "Example dataset"; container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(container.textContent).toContain("Import failed. Check the archive and try again."); expect(container.textContent).not.toContain("Invalid archive"); expect(input.value).toBe("Example dataset");
  });
});
