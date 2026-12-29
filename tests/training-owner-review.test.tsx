// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { JobHistory } from "@/components/job-history";
import { readableLog } from "@/components/job-logs";
import { LanguageProvider } from "@/components/language-provider";
import { TrainingJobDetail } from "@/components/training-job-detail";
import { featureKeys } from "@/components/optional-features";
import { trainingSummary } from "@/lib/training-summary";
import { translate } from "@/lib/i18n";

vi.mock("next/link", () => ({default: ({children,href}:{children:React.ReactNode;href:string}) => <a href={href}>{children}</a>}));
vi.mock("next/image", () => ({default: () => null}));
let host: HTMLElement, root:Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks();
  localStorage.removeItem(featureKeys.artifacts);
});

const config = {architecture:"yolo11s", init_mode:"custom", epochs:50, imgsz:640, batch:8, workers:2, device:"cuda",
  optimizer:"auto", lr0:0.01, patience:14, weight_decay:0.0005, seed:72, amp:true, freeze:4};
const run = {epochsCompleted:18,durationSeconds:65.1,effectiveConfiguration:{resolvedOptimizer:"AdamW",resolvedOptimizerDefaults:{lr:0.001667}}};
const job = {id:"first",type:"TRAINING",name:"Santu QA",storedName:"Santu QA",project:"Example project",dataset:"Fleet v1",
  configurationJson:JSON.stringify(config),training:trainingSummary(config,run),state:"COMPLETED",progress:100,
  createdAt:"2026-11-01T01:05:00Z",startedAt:"2026-11-01T01:05:52Z",finishedAt:"2026-11-01T01:07:02Z",
  error:null,archived:false,resultModelId:"model-1"};
const other = {...job,id:"second",name:"Fleet QA",storedName:"Fleet QA",state:"INTERRUPTED",resultModelId:null,progress:40,
  training:trainingSummary(config,null,{epoch:2,elapsedSeconds:8.88})};
const click = (el:Element) => act(async () => (el as HTMLElement).click());
const inspect = (id:string) => host.querySelector<HTMLButtonElement>("#job-"+id+" button[aria-controls]")!;

it("retains native settings and never infers epoch counts from percentages or a completed status",async () => {
  expect(trainingSummary(config).epochsCompleted).toBeNull();
  expect(trainingSummary(config,null,{epoch:-1,elapsedSeconds:-2})).toMatchObject({epochsCompleted:null,durationSeconds:null});
  expect(trainingSummary(config,run).autoConfig).toEqual({optimizer:"AdamW",lr0:"0.001667"});
  const old = {...job,id:"old",training:undefined,configurationJson:"not JSON",startedAt:null,finishedAt:null};
  await act(async () => root.render(<JobHistory title="Training" items={[job,other,old]}/>));
  const first = host.querySelector("#job-first")!;
  const facts = first.querySelector("dl")!;
  expect(facts.closest("details")).toBeNull();
  expect(facts.textContent).toContain("18 / 50");
  expect(facts.textContent).toContain("YOLO11S");
  expect(facts.textContent).toContain("NVIDIA CUDA");
  expect(first.textContent).toContain("Fleet v1");
  expect(first.textContent).toContain("Example project");
  expect(first.querySelector('a[href="/evaluation?modelId=model-1"]')).toBeTruthy();
  expect(host.querySelector("#job-second dl")?.textContent).toContain("2 / 50");
  expect(host.querySelector('#job-second a[href*="resume=second"]')).toBeTruthy();
  expect(host.querySelector("#job-old dl")?.textContent).toContain("— / —");
  expect(first.querySelectorAll("details dt")).toHaveLength(9);
  expect(first.textContent).toContain("AdamW");
  expect(first.textContent).toContain("0.001667");
  expect(first.textContent).not.toMatch(/weight_decay|patience|seed|frozen layers/i);
  expect(config).toMatchObject({patience:14,seed:72,optimizer:"auto",lr0:0.01});
});

it("keeps logs in each job, ignores a late response after closing, retains filters and never scrolls the page",async () => {
  const scroll = vi.spyOn(window,"scrollTo");
  let finish!: (response:Response) => void;
  const send = vi.fn().mockImplementationOnce(() => new Promise<Response>(resolve => {finish=resolve;}))
    .mockResolvedValueOnce(Response.json({files:{"worker.log":"second log"}}))
    .mockResolvedValueOnce(Response.json({code:"NO_LOGS",files:{}}))
    .mockResolvedValueOnce(Response.json({code:"UNKNOWN",error:"raw server path"},{status:500}));
  vi.stubGlobal("fetch",send);
  await act(async () => root.render(<JobHistory title="Training" items={[job,other]}/>));
  const search=host.querySelector<HTMLInputElement>('input[type="search"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search,"QA");
    search.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await click(inspect("first"));
  expect(host.querySelector("#job-first")?.textContent).toContain("Loading job logs");
  await click(inspect("first"));
  expect(inspect("first").getAttribute("aria-expanded")).toBe("false");
  expect(send.mock.calls[0][1].signal.aborted).toBe(true);
  await click(inspect("second"));
  await act(async () => finish(Response.json({files:{"worker.log":"late log"}})));
  expect(host.querySelector("#job-second pre")?.textContent).toContain("second log");
  expect(host.textContent).not.toContain("late log");
  expect(send.mock.calls[1][0]).toBe("/api/jobs/second/logs");
  await click(inspect("first"));
  expect(host.querySelector("#job-first")?.textContent).toContain("No worker log");
  await click(inspect("first")); await click(inspect("first"));
  expect(host.querySelector("#job-first [role=alert]")?.textContent).toContain("Could not load job logs");
  expect(host.textContent).not.toContain("raw server path");
  expect(search.value).toBe("QA");
  expect(scroll).not.toHaveBeenCalled();
});

it("formats terminal control sequences and carriage returns only for display",() => {
  const raw = "first\r\n\x1b[32m12%\x1b[0m\r\x1b[2K80%\n\x1b]0;session title\x07last\x1b[";
  expect(readableLog(raw)).toBe("first\n12%\n80%\nlast");
  expect(raw).toContain("\x1b[32m");
});

it.each(["en","ar"] as const)("preserves curves and CSV with optional originals and worker logs collapsed (%s)",async locale => {
  const monitor = { configuration:config,run,log:"\x1b[32mprogress\x1b[0m\rcomplete",nextLogOffset:20,
    metrics:[{epoch:1,"train/box_loss":0.75,"val/box_loss":0.85,"metrics/mAP50(B)":0.42}],hasRawMetrics:true,resultModelId:"model-1" };
  const initial = {...job,displayName:job.name};
  vi.stubGlobal("fetch",vi.fn(async (url:string) => Response.json(url.includes("/monitor") ? monitor : initial)));
  await act(async () => root.render(<LanguageProvider initialLocale={locale}><h1>{job.name}</h1><TrainingJobDetail initial={initial}/></LanguageProvider>));
  expect(host.textContent?.split(job.name)).toHaveLength(2);
  expect(host.querySelector("dl")?.querySelectorAll("dt")).toHaveLength(9);
  expect(host.querySelector("dl")?.textContent).toContain("AdamW");
  expect(host.querySelector("dl")?.textContent).not.toContain("seed");
  expect(host.querySelector('a[href="/training-jobs?fromModelId=model-1"]')?.textContent).toContain(translate(locale,"fineTuneExplanation"));
  const worker=[...host.querySelectorAll("details")].find(el=>el.querySelector("summary")?.textContent===translate(locale,"uiLiveWorkerLog"))!;
  expect(worker.open).toBe(false);
  const expand = async (value:boolean) => act(async () => { worker.open=value; worker.dispatchEvent(new Event("toggle")); });
  await expand(true);
  expect(worker.querySelector("pre")?.textContent).toBe("progress\ncomplete");
  await expand(false); await expand(true);
  expect(worker.querySelector("pre")?.getAttribute("dir")).toBe("ltr");
  expect(host.textContent).toContain(translate(locale,"singleObservation"));
  expect(host.textContent).not.toContain(translate(locale,"plotTraining"));
  localStorage.setItem(featureKeys.artifacts,"on");
  act(() => { window.dispatchEvent(new StorageEvent("storage",{key:featureKeys.artifacts})); });
  expect(host.textContent).toContain(translate(locale,"plotTraining"));
  expect(host.querySelector('a[download="results.csv"]')).toBeTruthy();
  expect(host.querySelectorAll('input[type="range"]:disabled').length).toBeGreaterThan(0);
  expect(monitor.log).toContain("\x1b[32m");
});

it("keeps the interrupted job at its own measured epoch when a later resume shares its CSV",async () => {
  const initial = {...other,displayName:other.name};
  const monitor = {configuration:config,run:{epochsCompleted:5,durationSeconds:99},log:"",nextLogOffset:0,
    metrics:Array.from({length:5},(_,i)=>({epoch:i+1,"train/box_loss":5-i})),hasRawMetrics:true};
  vi.stubGlobal("fetch",vi.fn(async (url:string) => Response.json(url.includes("/monitor") ? monitor : initial)));
  await act(async () => root.render(<TrainingJobDetail initial={initial} observation={other.training}/>));
  expect(host.textContent).toContain("2 / 50");
  expect(host.textContent).toContain("later epochs from a resumed run");
  expect(host.querySelector<HTMLInputElement>('input[type="range"]')?.max).toBe("1");
  expect(host.querySelector('a[download="results.csv"]')).toBeTruthy();
  expect(monitor.metrics).toHaveLength(5);
});
