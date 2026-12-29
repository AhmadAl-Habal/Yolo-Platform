// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/link", () => ({ default: ({ children, href }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("next/image", () => ({ default: () => null }));

vi.mock("@/components/result-viewer", () => ({ ResultViewer: () => null }));
vi.mock("@/components/ui/file-dropzone", () => ({ FileDropzone: ({ onSelectionChange }: { onSelectionChange: (files: File[]) => void }) => <button type="button" onClick={() => onSelectionChange([new File(["x"], "owner.jpg", { type: "image/jpeg" })])}>Fixture image</button> }));
vi.mock("@/lib/upload", () => ({ uploadFormData: vi.fn(async () => { throw new Error("Fixture diagnostic"); }) }));
import { knowledgePreference } from "@/components/optional-features";
import { LanguageProvider } from "@/components/language-provider";
import { AiStudio } from "@/components/ai-studio";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

function QuickTestModel({ models, initialModelId = models[0].id }: {
  models: {id:string; project:string; projectId:string; name:string; classes:string[]}[]; initialModelId?:string;
}) {
  return <AiStudio mode="inference" initialQuick initialModelId={initialModelId}
    initialProjectId={models.find(model => model.id === initialModelId)?.projectId}
    projects={models.map(model => ({id:model.projectId, name:model.project}))}
    models={models.map(model => ({...model,version:"1"}))}/>;
}
import { uploadFormData } from "@/lib/upload";

describe("Quick Test language", () => {
  it("selects CUDA, accepts a CPU override, and leaves thresholds to the server", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ health: { status: "ready" }, hardware: { devices: [{ type: "cuda", available: true }] }, classes: [] })));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:fixture"), revokeObjectURL: vi.fn() }));
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<QuickTestModel models={[{ id: "m", name: "QA", project: "A", projectId: "p", classes: [] }]}/>));
    const device = element.querySelector<HTMLOptionElement>('[value="cuda"]')!.parentElement as HTMLSelectElement;
    expect(device.value).toBe("cuda"); expect(element.textContent).not.toMatch(/NMS IoU|Advanced settings|Confidence threshold/);
    await act(async () => { device.value = "cpu"; device.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => [...element.querySelectorAll("button")].find(b => b.textContent === "Fixture image")!.click());
    await act(async () => { element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    const form = vi.mocked(uploadFormData).mock.calls.at(-1)![1];
    expect(form.get("device")).toBe("cpu"); expect(form.has("confidence")).toBe(false); expect(form.has("iou")).toBe(false);
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });

  it("shows a classified image validation failure in Arabic", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ classes: [], health: { status: "ready" }, hardware: { devices: [] } }) })));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:fixture"), revokeObjectURL: vi.fn() }));
    vi.mocked(uploadFormData).mockResolvedValueOnce({ ok: false, status: 400, body: { code: "QUICK_IMAGE_UNREADABLE", error: "The image could not be read." }, headers: new Headers() });
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><QuickTestModel models={[{ id: "m", name: "Owner model", project: "Owner project", projectId: "p", classes: ["vehicle"] }]}/></LanguageProvider>));
    await act(async () => [...element.querySelectorAll("button")].find((button) => button.textContent === "Fixture image")!.click());
    await act(async () => element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(element.textContent).toContain("تعذرت قراءة الصورة");
    expect(element.textContent).not.toContain("The image could not be read.");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it("shows localized upload errors without modifying model names", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ classes: [], health: { status: "ready" }, hardware: { devices: [] } }) })));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:fixture"), revokeObjectURL: vi.fn() }));
    const element = document.createElement("div"); document.body.append(element); const root = createRoot(element);
    await act(async () => root.render(<LanguageProvider initialLocale="ar"><QuickTestModel models={[{ id: "m", name: "Owner model", project: "Owner project", projectId: "p", classes: ["vehicle"] }]}/></LanguageProvider>));
    const selectFile = [...element.querySelectorAll("button")].find((button) => button.textContent === "Fixture image")!;
    await act(async () => selectFile.click());
    await act(async () => element.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(element.textContent).toContain("تعذر إكمال إجراء الاختبار السريع");
    expect(element.textContent).not.toContain("Fixture diagnostic");
    expect(element.textContent).toContain("Owner model");
    expect(element.textContent).toContain("vehicle");
    act(() => root.unmount()); element.remove(); vi.unstubAllGlobals();
  });
  it.each([false, true])("uses the selected model project and saves only once (integration %s)", async enabled => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.setItem(knowledgePreference, enabled ? "on" : "off");
    const completed = { id:"q", state:"COMPLETED", progress:100, predictions:{images:[]}, saved:false };
    let saves = 0;
    let payload;
    vi.stubGlobal("fetch", vi.fn(async (url:string, init?:RequestInit) => {
      if (init?.method === "PATCH") { saves++; payload = JSON.parse(String(init.body)); return Response.json({saved:true}); }
      if (url.endsWith("/quick-tests/q")) return Response.json({...completed,saved:!!saves});
      return Response.json({ health:{status:"ready"},hardware:{devices:[]},classes:[] });
    }));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL:vi.fn(() => "blob:test"),revokeObjectURL:vi.fn() }));
    vi.mocked(uploadFormData).mockResolvedValueOnce({ok:true,status:200,body:{ jobId:"q" },headers:new Headers()});
    const el = document.createElement("div"); document.body.append(el); const root = createRoot(el);
    await act(async () => root.render(<QuickTestModel initialModelId="vehicle" models={[
      {id:"ppe",name:"PPE",project:"First",projectId:"aa",classes:[]},
      {id:"vehicle",name:"Car",project:"Cars",projectId:"bb",classes:["car","plate"]}]}/>));
    expect(!!el.querySelector('a[href="/knowledge-base?project=bb"]')).toBe(enabled);
    await act(async () => [...el.querySelectorAll("button")].find(b=>b.textContent==="Fixture image")!.click());
    await act(async () => { el.querySelector("form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})); });
    expect(el.textContent).toContain("100%");
    expect(el.textContent).not.toMatch(/temporary/i);
    const save = [...el.querySelectorAll("button")].find(b=>/save to results/i.test(b.textContent!))!;
    await act(async () => { save.click(); save.click(); });
    localStorage.removeItem(knowledgePreference);
    expect(saves).toBe(1);
    expect(payload).toEqual({ manualLinks: [] });
    expect(el.querySelector('a[href="/results/q"]')).toBeTruthy();
    expect(el.textContent).not.toMatch(/save to results/i);
    act(() => root.unmount()); el.remove(); vi.unstubAllGlobals();
  });
});
