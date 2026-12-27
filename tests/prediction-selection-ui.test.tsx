// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));

vi.mock("@/lib/upload", () => ({ uploadFormData: vi.fn(() => new Promise(() => {})) }));
vi.mock("@/components/ui/file-dropzone", () => ({ FileDropzone: ({ onSelectionChange }: { onSelectionChange: (files: File[]) => void }) => <div><button onClick={() => onSelectionChange([new File(["1"], "one.jpg", { type: "image/jpeg" })])}>One new file</button><button onClick={() => onSelectionChange(Array.from({ length: 10 }, (_, i) => new File(["1"], `${i}.jpg`, { type: "image/jpeg" })))}>Ten new files</button><button onClick={() => onSelectionChange(Array.from({ length: 9 }, (_, i) => new File(["1"], `${i}.jpg`, { type: "image/jpeg" })))}>Remove one file</button><button onClick={() => onSelectionChange([])}>Clear new files</button></div> }));
import { AiStudio } from "@/components/ai-studio";
import { uploadFormData } from "@/lib/upload";
import { LanguageProvider } from "@/components/language-provider";

let container: HTMLDivElement, root: Root;
let offline = false;
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label)!;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); offline = false;
  vi.mocked(uploadFormData).mockReset().mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => url.includes("engine/status") ? { health: { status: offline ? "unavailable" : "ready" }, hardware: { devices: [{ type: "cpu", name: "CPU", available: true }] } } : url.includes("/catalog") ? { images: [{ id: "existing", projectId: "p", fileName: "existing.jpg" }] } : [] })));
  container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
async function renderStudio() { await act(async () => root.render(<AiStudio mode="inference" projects={[{ id: "p", name: "Project" }]} models={[{ id: "m", projectId: "p", name: "Model", version: "1" }]}/>)); }
async function selectModel() { const select = [...container.querySelectorAll("select")].find((element) => [...element.options].some((option) => option.value === "m"))!; await act(async () => { select.value = "m"; select.dispatchEvent(new Event("change", { bubbles: true })); }); }

describe("prediction form selection", () => {
  it("refreshes stale history when polling observes a terminal state", async () => {
    const original = fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/api/jobs?") ? Response.json([
      { id: "job1", type: "ANALYSIS", name: "QA job", state: "COMPLETED", createdAt: new Date().toISOString(), progress: 100 },
    ]) : original(url)));
    router.refresh.mockClear();
    const view = (state: string) => <AiStudio mode="inference" projects={[{ id: "p", name: "Project" }]} historyStates={{ job1: state }}/>;
    await act(async () => root.render(view("RUNNING")));
    expect(container.textContent).toContain("QA job");
    expect(router.refresh).toHaveBeenCalledTimes(1);
    await act(async () => root.render(view("COMPLETED")));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("explains missing model and includes newly selected images without library selection", async () => {
    await renderStudio(); expect(container.textContent).toContain("Select a validated model");
    await act(async () => button("One new file").click()); expect(button("Start Prediction").disabled).toBe(true);
    await selectModel(); expect(button("Start Prediction").disabled).toBe(false);
    await act(async () => button("Ten new files").click()); expect(container.textContent).toContain("10 new image(s) · 0 library image(s)");
    await act(async () => button("Remove one file").click()); expect(container.textContent).toContain("9 new image(s) · 0 library image(s)");
    await act(async () => button("Clear new files").click()); expect(button("Start Prediction").disabled).toBe(true); expect(container.textContent).toContain("Select at least one image");
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => checkbox.click()); expect(button("Start Prediction").disabled).toBe(false);
    await act(async () => button("One new file").click()); expect(container.textContent).toContain("1 new image(s) · 1 library image(s)");
  });
  it("explains an offline engine and allows a connection retry", async () => {
    offline = true; await renderStudio(); await selectModel(); await act(async () => button("One new file").click());
    expect(button("Start Prediction").disabled).toBe(true); expect(container.textContent).toContain("AI engine is offline");
    offline = false; await act(async () => button("Retry connection").click()); expect(button("Start Prediction").disabled).toBe(false);
  });
  it("prevents a duplicate submission while the upload is pending", async () => {
    await renderStudio(); await selectModel(); await act(async () => button("One new file").click());
    const start = button("Start Prediction");
    await act(async () => { start.click(); start.click(); });
    expect(uploadFormData).toHaveBeenCalledTimes(1);
    expect(button("Working…").disabled).toBe(true);
  });
  it("submits the explicit library image and all ten new images without advanced settings", async () => {
    vi.mocked(uploadFormData).mockResolvedValue({ ok: true, status: 201, headers: new Headers(), body: Array.from({ length: 10 }, (_, i) => ({ id: `new-${i}`, projectId: "p", fileName: `${i}.jpg` })) });
    await renderStudio(); await selectModel(); await act(async () => button("Ten new files").click());
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement; await act(async () => checkbox.click());
    const advanced = [...container.querySelectorAll("details")].find((element) => element.querySelector("summary")?.textContent?.trim() === "Advanced settings");
    expect(advanced).toBeUndefined(); expect(container.textContent).not.toContain("NMS IoU"); expect(button("Start Prediction").disabled).toBe(false);
    await act(async () => button("Start Prediction").click());
    const call = vi.mocked(fetch).mock.calls.find(([url, options]) => url === "/api/jobs" && options?.method === "POST");
    expect(call).toBeTruthy(); const body = JSON.parse(String(call![1]!.body));
    expect(body.imageIds).toHaveLength(11); expect(body.imageIds).toContain("existing");
    expect(body.configuration).toMatchObject({ confidence: 0.25, iou: 0.45, device: "cpu" });
  });
  it.each([0, 1, 10])("submits exact IDs for %i new images, using the library only when selected", async count => {
    const uploaded = Array.from({ length: count }, (_, i) => ({ id: "new-" + i, projectId: "p", fileName: i + ".jpg" }));
    vi.mocked(uploadFormData).mockResolvedValue({ ok: true, status: 201, body: uploaded, headers: new Headers() });
    await renderStudio(); await selectModel();
    await act(async () => {
      if (count === 0) container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
      else button(count === 1 ? "One new file" : "Ten new files").click();
    });
    const start = button("Start Prediction");
    expect(start.disabled).toBe(false);
    await act(async () => { start.click(); start.click(); });
    const posts = vi.mocked(fetch).mock.calls.filter(([url, init]) => url === "/api/jobs" && init?.method === "POST");
    expect(posts).toHaveLength(1);
    expect(JSON.parse(String(posts[0][1]?.body)).imageIds).toEqual(count ? uploaded.map(image => image.id) : ["existing"]);
    expect(uploadFormData).toHaveBeenCalledTimes(count ? 1 : 0);
  });

  it("shows a localized upload failure without exposing the diagnostic", async () => {
    vi.mocked(uploadFormData).mockRejectedValue(new Error("Connection interrupted"));
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><AiStudio mode="inference" projects={[{ id: "p", name: "Owner project" }]} models={[{ id: "m", projectId: "p", name: "Model", version: "1" }]}/></LanguageProvider>));
    await selectModel(); await act(async () => button("One new file").click());
    await act(async () => button("بدء التنبؤ").click());
    expect(container.textContent).toContain("فشل رفع الصور");
    expect(container.textContent).not.toContain("Connection interrupted");
    expect(container.textContent).toContain("Owner project");
  });
});
