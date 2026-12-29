// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { ModelRegistry } from "@/components/model-registry";
import { ResultViewer, type Predictions } from "@/components/result-viewer";
import { knowledgePreference, OptionalFeatures } from "@/components/optional-features";
import { LanguageProvider } from "@/components/language-provider";
import type { KnowledgeDisplay, KnowledgeView } from "@/server/knowledge/linking";
import { KnowledgeManager } from "@/components/knowledge-manager";
import { scopedHref } from "@/components/project-context";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({ default: ({ children,href }: { children: React.ReactNode; href:string }) => <a href={href}>{children}</a> }));
vi.mock("@/components/ui/tooltip", () => ({ Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  localStorage.setItem(knowledgePreference, "on");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); localStorage.removeItem(knowledgePreference); host.remove(); vi.unstubAllGlobals(); });
const sample: Predictions = { images:[{ imageId:"red", width:300, height:200, processingMilliseconds:12,
  detections:[{ classIndex:0,className:"truck",confidence:0.9,boxPixelsXYXY:[5,5,280,168] },{ classIndex:1,className:"plate",confidence:0.85,boxPixelsXYXY:[35,100,140,125] }],
  identifierObservations:[{ detectionIndex:1, normalizedIdentifier:"xy 12", ocr:{status:"recognized",engine:"rapidocr",text:"XY 12",confidence:0.93},vehicleDetectionIndices:[0],association:{status:"associated",vehicleIndex:0} }] }] };
const found:KnowledgeDisplay = { recordId:"fiction", recordName:"Fictional pickup", recordIdentifier:"XY12", status:"matched", method:"identifier",description:null, values:{ make:"QA",hidden:"Never render" },identifierEntered:"XY 12",historical:false,linkedAt:null };
const knowledge:KnowledgeView = { projectId:"cars",projectName:"Example cars",modelName:"Example model",links:{},fields:[{ key:"make",label:"Make",visibleInInspector:true },{key:"hidden",label:"Hidden",visibleInInspector:false}], candidates:{ "0:2": found } };
async function render(predictions=sample, view=knowledge, locale: "en"|"ar"="en") {
  await act(async () => root.render(<LanguageProvider initialLocale={locale}><ResultViewer jobId="job" predictions={predictions} knowledge={view} classColors={{}} imageInfo={{}}/></LanguageProvider>));
}
function click(name: string) { return act(async () => { [...host.querySelectorAll("button")].find(el=>el.textContent===name)!.click(); }); }
function enter(control: HTMLInputElement,value:string) {
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(control,value); control.dispatchEvent(new Event("input",{bubbles:true})); });
}
it("opens the plate, separates scores and suggestions, scopes record links and handles failure and retry", async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error("secret diagnostic"))
    .mockResolvedValueOnce(Response.json({candidate:{...found,recordId:null,status:"unmatched",identifierEntered:"NOPE"}}))
    .mockResolvedValueOnce(Response.json({candidate:{...found,identifierEntered:"xy12"}}))
    .mockResolvedValueOnce(Response.json({link:{...found,historical:true,identifierEntered:"xy12"}}));
  vi.stubGlobal("fetch",send);
  await render();
  expect(host.textContent).toContain("Fictional pickup");
  expect(host.textContent).toContain("93.00%");
  expect(host.textContent).toContain("85.0%");
  expect(host.textContent).not.toContain("Never render");
  expect([...host.querySelectorAll("a")].map(a => a.getAttribute("href"))).toContain("/knowledge-base?project=cars&record=fiction");
  expect(send).not.toHaveBeenCalled();
  const field = host.querySelector<HTMLInputElement>('section input[dir="auto"]')!;
  expect(field.value).toBe("XY 12");
  enter(field,"NOPE");
  await click("Match identifier");
  expect(host.textContent).toContain("Request failed");
  expect(host.textContent).not.toContain("secret diagnostic");
  expect(field.value).toBe("NOPE");
  await click("Match identifier");
  expect(host.textContent).toContain("No matching record in Example cars · NOPE");
  enter(field,"xy12"); await click("Match identifier");
  expect(host.textContent).toContain("Suggested record");
  await click("Confirm record link");
  expect(JSON.parse(send.mock.calls.at(-1)![1].body)).toMatchObject({identifier:"xy12",expectedRecordId:"fiction",detectionIndex:1});
  expect(host.textContent).toContain("Record link saved.");
  expect(host.textContent).toContain("Confirmed by review");
  expect(host.textContent).toContain("XY 12");
});
it("shows explicit review states for conflicting engines and an uncertain vehicle", async () => {
  const data = structuredClone(sample);
  const plate = data.images[0].identifierObservations![0];
  plate.ocr.verification = {status:"recognized",text:"ABCD",confidence:0.9};
  plate.association = {status:"ambiguous",vehicleIndex:null};
  await render(data,{...knowledge,candidates:{"0:2":{...found,recordId:null,status:"ambiguous"}}});
  expect(host.textContent).toContain("The readings differ");
  expect(host.textContent).toContain("Multiple records match");
  expect(host.textContent).toContain("No unique association");
  expect(host.textContent).not.toContain("Confirm record link");
});
it("renders Arabic for an unreadable plate without manufacturing a candidate", async () => {
  const data = structuredClone(sample);
  data.images[0].identifierObservations![0].ocr = {status:"unreadable",text:"",confidence:null};
  await render(data,{...knowledge,candidates:{}}, "ar");
  expect(host.textContent).toContain("غير مقروء");
  expect(host.textContent).toContain("المطابقة مع قاعدة البيانات");
  expect(host.textContent).not.toContain("Fictional pickup");
});
it("scopes navigation and exposes only relevant field settings",async () => {
  expect(scopedHref("/knowledge-base","car")).toBe("/knowledge-base?project=car");
  expect(scopedHref("/analysis-jobs","car","santu")).toBe("/analysis-jobs?projectId=car&modelId=santu");
  vi.stubGlobal("fetch",vi.fn(async () => Response.json({fields:[],records:[],recordChoices:[],classes:[],total:0,associations:[]})));
  await act(async () => root.render(<KnowledgeManager projects={[{id:"other",name:"Other"},{id:"car",name:"Example cars"}]} initialProjectId="car"/>));
  expect(host.querySelector("select")!.value).toBe("car");
  await click("Fields");
  const name = [...host.querySelectorAll("label")].find(el=>el.textContent?.includes("Display name"))!.querySelector("input")!;
  enter(name,"Owner Name");
  expect(host.querySelector<HTMLInputElement>('input[dir="ltr"]')!.value).toBe("owner_name");
  expect(host.textContent).toContain("Minimum length");
  const type = host.querySelector<HTMLSelectElement>("option[value=BOOLEAN]")!.parentElement as HTMLSelectElement;
  act(() => {type.value="BOOLEAN"; type.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(host.textContent).not.toContain("Minimum");
  expect(host.textContent).toContain("Apply Vehicle Registry template");
});
it.skipIf(!process.env.LOCALVISION_VEHICLE_REVIEW)("renders the real red pickup candidate before review with no manual input",async () => {
  const { pred,view } = JSON.parse(readFileSync(process.env.LOCALVISION_VEHICLE_REVIEW!,"utf8"));
  await render(pred,view);
  expect(host.textContent).toContain("Demo Vehicle 01");
  expect(host.textContent).toContain("Silverado");
  expect(host.textContent).toContain("99.43%");
  expect(host.querySelector<HTMLInputElement>('section input[dir="auto"]')!.value).toBe("BBX 3499");
  expect(host.textContent).toContain("Suggested record");
});

it("uses model-specific knowledge and prediction links and limits OCR settings to eligible cards", async () => {
  const model = { id:"santu", projectId:"cars", project:"Cars", name:"Selected model", version:"1", architecture:"yolo11n", ready:true, readiness:"Ready", archived:false, classes:["plate","vehicle"], status:"VALIDATED", description:null, tags:[], createdAt:"2026-12-24T00:00:00.000Z", trainingAt:null, trainingJobId:null, dataset:null, epochs:50, size:null, precision:null, recall:null, map50:null, map95:null, provenance:"fixture", experiment:{}, ocrCompatible:true };
  await act(async () => root.render(<ModelRegistry projects={[{id:"cars",name:"Cars"},{id:"ppe",name:"PPE"}]}
    items={[model,{...model,id:"ppe1",projectId:"ppe",project:"PPE",classes:["helmet"],ocrCompatible:false}]}/>));
  const links = () => [...host.querySelectorAll("article a")].map(a => a.getAttribute("href"));
  expect(links()).toContain("/knowledge-base?project=cars");
  expect(links()).toContain("/analysis-jobs?projectId=cars&modelId=santu");
  localStorage.setItem(knowledgePreference, "off");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: knowledgePreference })); });
  expect(host.querySelector('article a[href*="knowledge-base"]')).toBeNull();
  expect(links()).toContain("/analysis-jobs?projectId=cars&modelId=santu");
  expect([...host.querySelectorAll("article summary")].filter(e=>e.textContent?.includes("OCR"))).toHaveLength(1);
});

it("offers active scoped records, indicates an empty list, then confirms a direct link only on server success", async () => {
  const send = vi.fn().mockResolvedValueOnce(Response.json({recordChoices:[]}))
    .mockResolvedValueOnce(Response.json({recordChoices:[{id:"fiction",name:"Pickup",identifier:"XY12"}]}))
    .mockResolvedValueOnce(Response.json({code:"RECORD_INACTIVE"},{status:409}))
    .mockResolvedValueOnce(Response.json({recordChoices:[{id:"fiction",name:"Pickup",identifier:"XY12"}]}))
    .mockResolvedValueOnce(Response.json({link:{...found,method:"manual",historical:true}}));
  vi.stubGlobal("fetch",send);
  await render(sample,{...knowledge,candidates:{}});
  const open = () => act(async () => {
    [...host.querySelectorAll("summary")].find(s=>s.textContent==="Link a record directly")!.click();
    await new Promise(resolve=>setTimeout(resolve,10));
  });
  await open();
  expect(send.mock.calls[0][0]).toBe("/api/projects/cars/knowledge?choices=active");
  expect(host.textContent).toContain("No active records");
  await open(); await open();
  const select = () => act(() => {
    const el = host.querySelector<HTMLSelectElement>('select[aria-label="Select knowledge record"]')!;
    el.value="fiction"; el.dispatchEvent(new Event("change",{bubbles:true}));
  });
  select(); await click("Link record");
  expect(host.textContent).toContain("archived or is unavailable");
  expect(host.textContent).not.toContain("Record link saved.");
  await click("Retry"); select(); await click("Link record");
  expect(host.textContent).toContain("Record link saved.");
  expect(JSON.parse(send.mock.calls.at(-1)![1].body)).toMatchObject({recordId:"fiction",detectionIndex:1});
});

it.skipIf(!process.env.LOCALVISION_VEHICLE_REVIEW)("renders the saved snapshot reopened in a separate process", async () => {
  const dir = dirname(process.env.LOCALVISION_VEHICLE_REVIEW!);
  const {pred,view} = JSON.parse(readFileSync(join(dir,"vehicle-reopened.json"),"utf8"));
  await render(pred,view,"ar");
  expect(host.textContent).toContain("تم التأكيد بالمراجعة");
  expect(host.textContent).toContain("Demo Vehicle 01");
  expect(host.textContent).toContain("BBX3499");
  expect(host.textContent).toContain("BBX 3499");
  expect(host.textContent).not.toContain("سجل مقترح");
  expect([...host.querySelectorAll("a")].map(a=>a.getAttribute("href"))).toContain("/knowledge-base?project=" + view.projectId + "&record=" + view.links["0:2"].recordId);
  localStorage.setItem(knowledgePreference, "off");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: knowledgePreference })); });
  expect(host.textContent).not.toMatch(/Demo Vehicle|Demo Owner|Silverado|BBX3499|تم التأكيد بالمراجعة/);
  expect(host.querySelector('a[href*="knowledge-base"]')).toBeNull();
  expect(host.textContent).toContain("BBX 3499");
  expect(host.textContent).toContain("rapidocr");
  localStorage.setItem(knowledgePreference, "on");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: knowledgePreference })); });
  expect(host.textContent).toContain("Demo Vehicle 01");
});

it("keeps standalone OCR, crop and retry with no lookup, including when knowledge data is absent", async () => {
  localStorage.removeItem(knowledgePreference);
  const send = vi.fn().mockResolvedValueOnce(Response.json({ result: { status:"recognized",engine:"rapidocr",text:"XY 23",confidence:0.97 } }))
    .mockResolvedValueOnce(Response.json({ code:"OCR_RETRY_FAILED" },{ status:503 }));
  vi.stubGlobal("fetch",send);
  await act(async () => root.render(<ResultViewer jobId="job" predictions={sample} knowledge={null} classColors={{}} imageInfo={{}}/>));
  expect(host.textContent).toContain("XY 12");
  expect(host.textContent).toContain("93.00%");
  expect(host.textContent).toContain("rapidocr");
  expect(host.querySelector('svg[viewBox="35 100 105 25"]')).toBeTruthy();
  await click("Retry OCR");
  expect(host.textContent).toContain("XY 23");
  expect(host.textContent).toContain("97.00%");
  await click("Retry OCR");
  expect(host.textContent).toContain("OCR retry failed.");
  expect(send.mock.calls.map(call=>call[0])).toEqual(["/api/identifier-ocr","/api/identifier-ocr"]);
  expect(host.textContent).not.toMatch(/database matching|knowledge|vehicle association|link a record|identifier to look up/i);
});

it.each(["en","ar"] as const)("hides stored snapshots and controls immediately while preserving OCR and original data (%s)",async locale => {
  localStorage.removeItem(knowledgePreference);
  const view = {...knowledge,links:{"0:2":{...found,historical:true}}};
  const original = structuredClone(view);
  await act(async () => root.render(<LanguageProvider initialLocale={locale}><OptionalFeatures/>
    <div id="viewer"><ResultViewer jobId="job" predictions={sample} knowledge={view} classColors={{}} imageInfo={{}}/></div></LanguageProvider>));
  const viewer = host.querySelector("#viewer")!;
  const toggle = host.querySelector<HTMLButtonElement>('[role="switch"]')!;
  function off() {
    expect(viewer.textContent).toContain("XY 12");
    expect(viewer.textContent).toContain("rapidocr");
    expect(viewer.textContent).not.toMatch(/Fictional pickup|XY12|knowledge|vehicle association|database matching|link a record|match identifier|الربط بالمركبة|قاعدة المعرفة|المطابقة مع قاعدة البيانات|مطابقة المعرّف/i);
    expect(viewer.querySelector('a[href*="knowledge-base"]')).toBeNull();
    expect(viewer.querySelector('a[href*="projectId=cars"]')).toBeTruthy();
  }
  off();
  await act(async () => toggle.click());
  expect(viewer.textContent).toContain("Fictional pickup");
  expect(viewer.querySelector('a[href*="record=fiction"]')).toBeTruthy();
  await act(async () => toggle.click());
  off();
  expect(view).toEqual(original);
});

it("honors a change in another tab during OCR and never follows it with a hidden lookup", async () => {
  let resolve!: (response: Response) => void;
  const send = vi.fn(() => new Promise<Response>(accept => { resolve = accept; }));
  vi.stubGlobal("fetch", send);
  await render();
  await click("Retry OCR");
  expect(host.textContent).toContain("Reading…");
  localStorage.setItem(knowledgePreference, "off");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: knowledgePreference })); });
  await act(async () => resolve(Response.json({ result: { status: "recognized", engine: "rapidocr", text: "QA 555", confidence: 0.88 } })));
  expect(host.textContent).toContain("QA 555");
  expect(host.textContent).not.toContain("Fictional pickup");
  expect(send).toHaveBeenCalledOnce();
});

it.each(["unreadable", "unavailable"])("shows an independent OCR %s state", async status => {
  localStorage.removeItem(knowledgePreference);
  const pred = structuredClone(sample);
  pred.images[0].identifierObservations![0].ocr = { status, text: "", confidence: null, engine: "tesseract" };
  await render(pred);
  expect(host.textContent).toContain(status);
  expect(host.textContent).toContain("Retry OCR");
  expect(host.textContent).toContain("No text");
  expect(host.textContent).not.toMatch(/Fictional pickup|enter the identifier|match identifier|knowledge/i);
  if (status === "unavailable") expect(host.textContent).toContain("System Status");
});

it("omits the entire class record panel for ordinary detections without OCR", async () => {
  localStorage.removeItem(knowledgePreference);
  const image = { ...sample.images[0], identifierObservations: undefined };
  await render({ images: [image] }, { ...knowledge, links: { "0:1": { ...found, method: "class" } } });
  expect(host.textContent).toContain("truck");
  expect(host.textContent).not.toMatch(/Fictional pickup|knowledge|retry OCR|refresh class|link a record/i);
  expect(host.textContent).toContain("Export CSV");
});
