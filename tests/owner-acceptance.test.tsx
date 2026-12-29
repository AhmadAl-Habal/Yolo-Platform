// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageProvider } from "@/components/language-provider";
import { AdvancedTrainingStudio } from "@/components/advanced-training-studio";
import { IdentifierConfigFields } from "@/components/identifier-config-fields";
import { TrainingHistory } from "@/components/training-history";
import { parseTrainingCsv, summarizeSeries, trainingHistory } from "@/lib/evaluation-data";
import { suggestOcrClasses } from "@/lib/ocr-classes";
import { validateIdentifierConfig } from "@/server/identifier-config";
import { presetSettings } from "@/lib/training-presets";
import { trainingConfigurationSchema } from "@/server/ai/contracts";
import { quickTestInput } from "@/server/quick-test";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({ default: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));

let root: Root, host: HTMLElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  push.mockClear();
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
const render = (node: React.ReactNode, locale: "ar" | "en" = "en") => act(async () => root.render(<LanguageProvider initialLocale={locale}>{node}</LanguageProvider>));
const button = (label: string) => [...host.querySelectorAll("button")].find(b => b.textContent === label)!;
function selectWith(value: string) {
  return [...host.querySelectorAll("select")].find(s => [...s.options].some(o => o.value === value))!;
}
async function select(value: string) {
  const input = selectWith(value);
  await act(async () => { input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); });
}
async function fill(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const props = { projects: [{ id: "p", name: "QA" }, { id: "q", name: "Other" }], datasets: [{ id: "d", label: "Ready", projectId: "p" }, { id: "e", label: "Other data", projectId: "q" }], models: [], interrupted: [] };
const preflight = { ready: true, errors: [], warnings: [], dataset: { imageCounts: {}, names: [] } };

function setup(cuda: boolean, memoryBytes?: number) {
  const calls: { url: string; data: Record<string, unknown> }[] = [];
  const status = cuda && !memoryBytes && process.env.LOCALVISION_ACCEPTANCE_HARDWARE
    ? JSON.parse(readFileSync(process.env.LOCALVISION_ACCEPTANCE_HARDWARE, "utf8"))
    : { health: { status: "ready" }, hardware: { devices: [{ type: "cuda", available: cuda, memoryBytes }] } };
  vi.stubGlobal("fetch", vi.fn(async (url: string, options: RequestInit) => {
    if (url.includes("engine/status")) return Response.json(status);
    if (url.includes("base-models")) return Response.json({ models: [] });
    calls.push({ url, data: JSON.parse(String(options.body)) });
    return Response.json(url.endsWith("preflight") ? preflight : { id: "started" });
  }));
  return calls;
}

it.each([[2, 1, 320, 0], [4, 2, 416, 1], [8, 8, 640, 2]])("selects a safe default for %i GiB and submits the same effective settings", async (gib, batch, imgsz, workers) => {
  const posts = setup(true, gib * 1024 ** 3);
  await render(<AdvancedTrainingStudio {...props}/>);
  expect(selectWith("Low Memory").value).toBe(gib <= 4 ? "Low Memory" : "Balanced Training");
  await fill(host.querySelector("input[required]")!, "VRAM");
  await act(async () => button("Start training").click());
  for (const post of posts) expect(post.data).toMatchObject({ configuration: { device: "cuda", batch, imgsz, workers, cache: "none", amp: true } });
  expect(posts).toHaveLength(2);
  if (gib <= 4) expect(presetSettings("Quick Smoke Test", undefined, gib * 1024 ** 3)).toMatchObject({ batch, imgsz, workers, epochs: 1 });
});

it.each([true, false])("reapplies presets with CUDA available = %s, then respects a manual device", async cuda => {
  const posts = setup(cuda);
  await render(<AdvancedTrainingStudio {...props}/>);
  const preset = selectWith("Balanced Training"), device = selectWith("cpu");
  const epochs = host.querySelector<HTMLInputElement>('input[type="number"]')!;
  expect(preset.value).toBe("Balanced Training"); expect(epochs.value).toBe("50");
  expect(host.querySelectorAll('input[type="number"]')).toHaveLength(1);
  expect(host.textContent).not.toMatch(/Initialization mode|Run preflight|Advanced settings|Save current settings|Review effective|Warmup|Optimizer/i);
  expect(device.value).toBe(cuda ? "cuda" : "cpu");
  expect(device.querySelector<HTMLOptionElement>('[value="cuda"]')!.disabled).toBe(!cuda);
  for (const name of ["Quick Smoke Test", "Low Memory", "Extended Training", "Balanced Training"]) {
    await select("CPU-Compatible"); expect(device.value).toBe("cpu");
    await select(name); expect(device.value).toBe(cuda ? "cuda" : "cpu");
    if (name === "Quick Smoke Test") expect(host.textContent).toContain("Do not use it to judge model quality");
  }
  await select("cpu"); await select("q"); expect(selectWith("e").value).toBe("e");
  expect(selectWith("d")).toBeUndefined();
  await select("yolo11s"); await fill(epochs, "17"); await fill(host.querySelector("input[required]")!, "Experiment");
  expect(device.value).toBe("cpu"); expect(epochs.value).toBe("17");
  const start = button("Start training");
  await act(async () => { start.click(); start.click(); });
  expect(posts.map(p => p.url)).toEqual(["/api/training/preflight", "/api/jobs"]);
  expect(posts[1].data).toEqual({ ...posts[0].data, name: "Experiment", type: "TRAINING" });
  expect(posts[1].data).toMatchObject({ projectId: "q", datasetVersionId: "e", configuration: {
    device: "cpu", init_mode: "pretrained", epochs: 17, architecture: "yolo11s", batch: 8, workers: 2, imgsz: 640, amp: false, seed: 42, patience: 15,
  } });
  expect(trainingConfigurationSchema.parse(posts[1].data.configuration)).toEqual(posts[1].data.configuration);
  expect(push).toHaveBeenCalledExactlyOnceWith("/training-jobs/started");
});

it("blocks a failed check and retries once with restored CUDA settings", async () => {
  const posts = setup(true);
  await render(<AdvancedTrainingStudio {...props}/>);
  await select("CPU-Compatible"); await select("Balanced Training");
  await fill(host.querySelector("input[required]")!, "Retry");
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ...preflight, ready: false, errorCodes: ["NO_ANNOTATIONS"], errors: ["No annotations"] }));
  await act(async () => button("Start training").click());
  expect(host.textContent).toContain("No annotations"); expect(posts).toHaveLength(0);
  expect(selectWith("cpu").value).toBe("cuda");
  await act(async () => button("Start training").click());
  expect(posts[1].data).toMatchObject({ name: "Retry", configuration: { device: "cuda", amp: true, workers: 2, batch: 8, epochs: 50 } });
});

it("honors a CPU preset selected before hardware detection completes", async () => {
  setup(true);
  let finish!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await render(<AdvancedTrainingStudio {...props}/>);
  await select("CPU-Compatible");
  await act(async () => finish(Response.json({ health: { status: "ready" }, hardware: { devices: [{ type: "cuda", available: true }] } })));
  expect(selectWith("cpu").value).toBe("cpu");
  await select("Quick Smoke Test"); expect(selectWith("cpu").value).toBe("cuda");
});

it("preserves exact model labels and rejects duplicates, overlapping roles and invented names", () => {
  const classes = ["License-plate", "Car", "Motorcycle"];
  const mapping = JSON.stringify(classes.map((name, index) => ({ name, index })));
  const config = suggestOcrClasses(classes).selection;
  expect(validateIdentifierConfig(config, mapping)).toEqual({ plateClasses: ["License-plate"], vehicleClasses: ["Car", "Motorcycle"] });
  for (const vehicleClasses of [["car"], ["Car", "Car"], ["License-plate"], ["missing"]]) expect(() => validateIdentifierConfig({ ...config, vehicleClasses }, mapping)).toThrow();
  expect(suggestOcrClasses(["license-plate", "vehicle"]).selection).toEqual({ plateClasses: ["license-plate"], vehicleClasses: ["vehicle"] });
  expect(suggestOcrClasses(["License_Plate", "truck"]).certain).toBe(true);
  expect(suggestOcrClasses(["plate", "license plate", "Car"]).certain).toBe(false);
  expect(suggestOcrClasses(["helmet", "forklift"]).relevant).toBe(false);
  expect(quickTestInput.parse({ modelId: "m", device: "cpu" })).toEqual({ modelId: "m", device: "cpu", confidence: .25, iou: .45 });
});

it("requires explicit ambiguous OCR choices, persists opt-out and hides unrelated models", async () => {
  const classes = ["plate", "license plate", "car", "truck"];
  const change = vi.fn(), block = vi.fn();
  let saved: unknown = "unset";
  vi.stubGlobal("fetch", vi.fn(async (url: string, opts: RequestInit) => {
    if (opts.method === "PUT") saved = JSON.parse(String(opts.body)).config;
    return Response.json({ config: null, classes: url.includes("/ppe/") ? ["helmet", "vest"] : classes });
  }));
  const view = (id: string) => <IdentifierConfigFields key={id} modelId={id} onChange={change} onBlock={block}/>;
  await render(view("vehicle"));
  const toggle = host.querySelector("input")!;
  expect(toggle.checked).toBe(false); expect(change).toHaveBeenCalledWith(null);
  await act(async () => toggle.click()); expect(block).toHaveBeenLastCalledWith("ocrChoose");
  const roles = host.querySelectorAll("fieldset fieldset");
  await act(async () => roles[0].querySelector<HTMLInputElement>('[value="license plate"]')!.click());
  expect(roles[1].querySelector<HTMLInputElement>('[value="license plate"]')!.disabled).toBe(true);
  await act(async () => roles[1].querySelector<HTMLInputElement>('[value="truck"]')!.click());
  expect(change).toHaveBeenLastCalledWith({ plateClasses: ["license plate"], vehicleClasses: ["truck"] });
  await act(async () => toggle.click()); await act(async () => button("Save model settings").click());
  expect(saved).toBeNull();
  await render(view("ppe")); expect(host.querySelector("input")).toBeNull();
});

const csv = "epoch, train/box_loss, val/box_loss, metrics/mAP_0.5,metrics/mAP_0.5:0.95,metrics/precision(B),metrics/recall(B)\n1,1.21,0.9,0.89,0.41,0.9,0.75\n2,,1.0,0.84,,0,1\n4,0.81,0.8,0.85,0.45,,";
it("keeps blanks unavailable, recovers legacy headers and reports metric-specific extrema", () => {
  const rows = trainingHistory(parseTrainingCsv(csv));
  expect(rows[1]).toMatchObject({ trainBox: null, precision: 0, recall: 1, mAP50_95: null });
  expect(summarizeSeries(rows, "trainBox").best).toEqual({ epoch: 4, value: 0.81 });
  expect(summarizeSeries(rows, "mAP50")).toEqual({ best: { epoch: 1, value: .89 }, latest: { epoch: 4, value: .85 } });
  expect(summarizeSeries(rows, "precision").latest).toEqual({ epoch: 2, value: 0 });
  expect(summarizeSeries(rows, "valDfl").best).toBeNull();
});
it.each(["en", "ar"] as const)("renders accessible %s chart readouts with pointer and keyboard selection", async locale => {
  await render(<><div data-theme-control><ThemeToggle/></div><TrainingHistory history={trainingHistory(parseTrainingCsv(csv))} url="/original"/></>, locale);
  const toggle = host.querySelector<HTMLButtonElement>("[data-theme-control] button")!;
  for (const theme of ["dark", "light"]) {
    await act(async () => toggle.click());
    expect(document.documentElement.dataset.theme).toBe(theme);
    expect(window.localStorage.getItem("localvision-theme")).toBe(theme);
    expect(document.documentElement.dir).toBe(locale === "ar" ? "rtl" : "ltr");
    expect(host.querySelector('input[type="range"]')?.getAttribute("dir")).toBe("ltr");
  }
  const help = host.querySelector<HTMLButtonElement>('button[aria-label="CIoU"]')!;
  await act(async () => help.focus());
  expect(document.querySelector('[role="tooltip"]')?.textContent).toContain("ρ²/c²");
  await act(async () => help.blur());
  expect(host.querySelectorAll('[role="img"]')).toHaveLength(4);
  expect(host.querySelector("a")?.download).toBe("results.csv");
  expect(host.textContent).toContain(locale === "en" ? "Validation Distribution Focal Loss" : "خسارة التوزيع البؤرية للتحقق");
  const plot = host.querySelector<HTMLDivElement>('[role="img"]')!;
  vi.spyOn(plot, "getBoundingClientRect").mockReturnValue({ left: 0, width: 300 } as DOMRect);
  const readout = host.querySelector("output")!;
  expect(readout.textContent).toBe(new Intl.NumberFormat(locale).format(.81));
  await act(async () => plot.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 0 })));
  expect(readout.textContent).toBe(new Intl.NumberFormat(locale).format(1.21));
  await act(async () => plot.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 300 })));
  expect(readout.textContent).toBe(new Intl.NumberFormat(locale).format(.81));
  await fill(host.querySelector('input[type="range"]')!, "1");
  expect(readout.textContent).toBe(locale === "en" ? "Unavailable" : "غير متاح");
  await render(<TrainingHistory history={[]} url={null}/>, locale);
  expect(host.querySelector("a")).toBeNull(); expect(host.querySelector("output")).toBeNull();
});

it.skipIf(!process.env.LOCALVISION_ACCEPTANCE_CSV)("shows real CSV values in every chart at the first, middle and final epoch", async () => {
  const headers = ["train/box_loss", "train/cls_loss", "train/dfl_loss", "val/box_loss", "val/cls_loss", "val/dfl_loss", "metrics/mAP50(B)", "metrics/mAP50-95(B)", "metrics/precision(B)", "metrics/recall(B)"];
  for (const file of JSON.parse(process.env.LOCALVISION_ACCEPTANCE_CSV!) as string[]) {
    const raw = readFileSync(file, "utf8");
    const [line, ...rows] = raw.trim().split(/\r?\n/);
    const keys = line.split(",").map(s => s.trim());
    await render(<TrainingHistory key={file} history={trainingHistory(parseTrainingCsv(raw))} url="/original"/>);
    for (const index of [0, Math.floor(rows.length / 2) - 1, rows.length - 1]) {
      for (const control of host.querySelectorAll<HTMLInputElement>('input[type="range"]')) await fill(control, String(index));
      const expected = headers.map((key, i) => {
        const value = Number(rows[index].split(",")[keys.indexOf(key)]);
        return i < 6 ? String(value) : Number((value * 100).toFixed(6)) + "%";
      });
      expect([...host.querySelectorAll("output")].map(item => item.textContent)).toEqual(expected);
    }
  }
});

it("keeps a custom fine-tune bound to its trusted source when applying a preset", async () => {
  const posts = setup(true);
  await render(<AdvancedTrainingStudio {...props} fromModelId="m" models={[{ id: "m", name: "Owner model", projectId: "q", architecture: "yolo11s", origin: "LOCAL" }]}/>);
  await select("Low Memory");
  expect(selectWith("p").disabled).toBe(true);
  expect(selectWith("yolo11s").disabled).toBe(true);
  await act(async () => button("Start training").click());
  expect(posts[1].data).toMatchObject({ projectId: "q", sourceModelId: "m", datasetVersionId: "e",
    configuration: { init_mode: "custom", architecture: "yolo11s", workers: 1, batch: 2, imgsz: 416, device: "cuda" } });
});

it("locks the original interrupted job settings and refuses resume on unavailable CUDA", async () => {
  const job = { id: "original", projectId: "p", name: "QA", datasetVersionId: "d", architecture: "yolo11n",
    epochs: 1, device: "cuda", settings: { ...presetSettings("Quick Smoke Test"), optimizer: "AdamW" } };
  setup(false);
  const studio = (key: string) => <AdvancedTrainingStudio {...props} key={key} resumeId={job.id} interrupted={[job]}/>;
  await render(studio("cpu"));
  expect(button("Start training").disabled).toBe(true);
  expect(host.textContent).toContain("Resume requires the original device");
  const posts = setup(true);
  await render(studio("gpu"));
  expect(selectWith("d").disabled).toBe(true);
  expect(selectWith("cpu").disabled).toBe(true);
  expect(selectWith("Quick Smoke Test")).toBeUndefined();
  await act(async () => button("Start training").click());
  expect(posts[1].data).toMatchObject({ resumeJobId: "original", configuration: { ...job.settings, init_mode: "resume" } });
});

it("copies scratch parameters without offering an initialization selector or forwarding internal keys", async () => {
  const posts = setup(true);
  const settings = { ...presetSettings("Quick Smoke Test"), init_mode: "scratch", datasetVersionId: "d", source_model_key: "internal-only" };
  await render(<AdvancedTrainingStudio {...props} duplicateId="previous" copy={{ name: "Saved", projectId: "p", settings }}/>);
  expect(selectWith("scratch")).toBeUndefined();
  await act(async () => button("Start training").click());
  expect(posts[1].data.configuration).toEqual({ ...presetSettings("Quick Smoke Test"), init_mode: "scratch" });
});

it("preselects only exact compatible OCR labels, keeps saved opt-out, then allows deliberate activation", async () => {
  const change = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json({ config: null, disabled: url.includes("/off/"), classes: ["Car", "License-plate", "Motorcycle"] })));
  const view = (key: string) => <IdentifierConfigFields key={key} modelId={key} onChange={change}/>;
  const expected = { plateClasses: ["License-plate"], vehicleClasses: ["Car", "Motorcycle"] };
  await render(view("on")); expect(change).toHaveBeenLastCalledWith(expected);
  await render(view("off")); expect(change).toHaveBeenLastCalledWith(null);
  expect(host.querySelector("input")!.checked).toBe(false);
  await act(async () => host.querySelector("input")!.click());
  expect(change).toHaveBeenLastCalledWith(expected);
});

it.each(["en", "ar"] as const)("targets the chosen weights, preserves input and refreshes preflight without starting training (%s)", async locale => {
  const calls: string[] = [];
  const scroll = vi.fn();
  let state = "not-installed";
  const ids = ["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"];
  vi.stubGlobal("fetch", vi.fn(async (url: string, opts: RequestInit = {}) => {
    calls.push(url);
    if (url.includes("engine/status")) return Response.json({ health: { status: "ready" }, hardware: { devices: [] } });
    if (url === "/api/base-models") return Response.json({ models: ids.map(id => ({ id, name: id, bytes: 100, state: id === "yolo11m" ? state : "installed" })) });
    if (url === "/api/base-models/yolo11m" && JSON.parse(String(opts.body)).action === "install") {
      state = "installed";
      return Response.json({ state: "downloading", progress: 0 });
    }
    if (url.endsWith("preflight")) return Response.json(preflight);
    return Response.json({}, { status: 400 });
  }));
  await render(<AdvancedTrainingStudio {...props}/>, locale);
  const details = host.querySelector<HTMLDetailsElement>("#base-models")!;
  expect(details.open).toBe(false);
  const arch = selectWith("yolo11n");
  expect(arch.value).toBe("yolo11n");
  expect([...arch.options].map(o => o.value)).toEqual(ids);
  expect(host.querySelector("#weights-state")?.textContent).toContain("YOLO11N");
  await select("q");
  await select("yolo11m");
  const trainingName = host.querySelector<HTMLInputElement>("input[required]")!;
  const epochs = host.querySelector<HTMLInputElement>("#training-epochs")!;
  await fill(trainingName, "تجربة QA"); await fill(epochs, "17");
  const start = button(locale === "en" ? "Start training" : "بدء التدريب");
  expect(start.disabled).toBe(true);
  const target = host.querySelector<HTMLElement>("#weights-yolo11m")!;
  target.scrollIntoView = scroll;
  await act(async () => host.querySelector<HTMLButtonElement>('button[aria-controls="base-models"]')!.click());
  expect(details.open).toBe(true);
  expect(document.activeElement).toBe(target);
  expect(scroll).toHaveBeenCalledOnce();
  expect(calls.filter(c => c.includes("base-models/"))).toHaveLength(0);
  await act(async () => target.querySelector<HTMLButtonElement>("fieldset button")!.click());
  expect(calls.filter(c => c.includes("base-models/"))).toEqual(["/api/base-models/yolo11m"]);
  expect(calls.filter(c => c.endsWith("preflight"))).toHaveLength(1);
  expect(calls).not.toContain("/api/jobs");
  expect(arch.value).toBe("yolo11m");
  expect(trainingName.value).toBe("تجربة QA");
  expect(epochs.value).toBe("17");
  expect(selectWith("q").value).toBe("q"); expect(selectWith("e").value).toBe("e");
  expect(start.disabled).toBe(false);
  expect(host.querySelector('button[aria-controls="base-models"]')).toBeNull();
  expect(host.textContent).toContain(locale === "en" ? "Preflight ready" : "الفحص المسبق جاهز");
});

it("keeps installation failures on the right card and never requires an official download to fine-tune", async () => {
  const installed = { id: "yolo11s", name: "YOLO11S", state: "not-installed", bytes: 100 };
  const send = vi.fn(async (url: string) => {
    if (url.includes("engine/status")) return Response.json({ health: { status: "ready" }, hardware: { devices: [] } });
    if (url === "/api/base-models") return Response.json({ models: [installed] });
    return Response.json({ code: "BASE_ACTION_FAILED" }, { status: 503 });
  });
  vi.stubGlobal("fetch",send);
  await render(<AdvancedTrainingStudio key="new" {...props}/>);
  await select("yolo11s");
  await act(async () => host.querySelector<HTMLButtonElement>("#weights-yolo11s fieldset button")!.click());
  expect(host.querySelector("#weights-yolo11s [role=alert]")).toBeTruthy();
  expect(send.mock.calls.flat()).not.toContain("/api/jobs");
  await render(<AdvancedTrainingStudio key="model" {...props} fromModelId="m" models={[{ id:"m",projectId:"p",name:"Local",origin:"LOCAL",architecture:"yolo11s" }]}/>);
  expect(selectWith("yolo11s").disabled).toBe(true);
  expect(host.querySelector('button[aria-controls="base-models"]')).toBeNull();
  expect(button("Start training").disabled).toBe(false);
});
