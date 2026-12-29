// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/language-provider";
import { PredictionPage, type PredictionQuery } from "@/components/prediction-page";
import { DatasetFormatGuide } from "@/components/dataset-format-guide";
import { exampleYaml } from "@/lib/dataset-guide";
import { uploadFormData } from "@/lib/upload";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({refresh}) }));
vi.mock("next/link", () => ({default: ({href,children}:{href:string; children:ReactNode}) => <a href={href}>{children}</a>}));
vi.mock("next/image", () => ({default: () => null}));
vi.mock("@/lib/upload", () => ({uploadFormData:vi.fn()}));
vi.mock("@/server/db/client", () => ({db:{
  project:{findMany:async()=>[{id:"p1",name:"Other"},{id:"p2",name:"Fleet"}]},
  modelRecord:{findMany:async()=>["untrusted","vehicle","other"].map((id,i)=>({
    id,projectId:i === 2 ? "p1":"p2",name:id,version:"v1",createdAt:new Date(0),architecture:"yolo11n",
    classMappingJson:'[{"index":0,"name":"plate"}]',
  }))},
  libraryImage:{findMany:async({where}:{where:{id?:{in:string[]}}})=>["one","two"]
    .filter(id=>!where.id || where.id.in.includes(id)).map(id=>({id,projectId:"p2",fileName:id+".jpg"}))},
  job:{findMany:async()=>[]},
}}));
vi.mock("@/server/jobs/history",()=>({jobHistory:async()=>[]}));
vi.mock("@/server/quick-test",()=>({quickTestConfig:()=>null}));
vi.mock("@/server/models/readiness",()=>({verifyTrustedModel:async({id}:{id:string})=>({ready:id!=="untrusted"})}));
vi.mock("@/components/result-viewer",()=>({ResultViewer:()=> <div>Fixture overlay</div>}));

let host: HTMLDivElement, root: Root, saved=false;
const api = vi.fn(async (url:string,init?:RequestInit)=>{
  if(url.includes("engine/status")) return Response.json({health:{status:"ready"},hardware:{devices:[{type:"cuda",available:true,name:"GPU QA"}]}});
  if(url.endsWith("/identifier-config")) return Response.json({classes:["plate"],disabled:true});
  if(url.endsWith("/catalog")) return Response.json({images:[]});
  if(url.includes("quick-tests/q")) {
    if(init?.method==="PATCH") saved=true;
    return Response.json({state:"COMPLETED",saved,id:"q",progress:100,predictions:{images:[]}});
  }
  if(url==="/api/jobs") return Response.json({id:"batch",displayName:"Batch"});
  return Response.json([]);
});
beforeEach(()=>{
  saved=false;
  vi.clearAllMocks();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  vi.stubGlobal("fetch",api);
  vi.stubGlobal("DataTransfer",class {
    files:File[]=[];
    items={add:(file:File)=>this.files.push(file)};
  });
  vi.stubGlobal("URL",Object.assign(URL,{createObjectURL:()=> "blob:fixture",revokeObjectURL:vi.fn()}));
  host=document.createElement("div");document.body.append(host);root=createRoot(host);
  vi.mocked(uploadFormData).mockImplementation(async (url,form)=>({
    ok:true,status:201,headers:new Headers(),
    body:url==="/api/quick-tests"?{jobId:"q"}:form.getAll("images").map((f,i)=>({id:"new"+i,fileName:(f as File).name,projectId:"p2"}))
  }));
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.unstubAllGlobals();window.history.replaceState(null,"","/");});

async function open(query:PredictionQuery={}, quick=false, locale:"en"|"ar"="en"){
  history.replaceState(null,"",(quick?"/quick-test":"/analysis-jobs")+"?"+new URLSearchParams(query));
  const page = await PredictionPage({query,quick});
  await act(async()=>root.render(<LanguageProvider initialLocale={locale}>{page}</LanguageProvider>));
}
const button=(name:string)=>Array.from(host.querySelectorAll("button")).find(b=>b.textContent===name || b.getAttribute("aria-label")===name)!;
const click=async (name:string)=>act(async()=>button(name).click());
async function files(name:string,n:number){
  const input=host.querySelector<HTMLInputElement>('input[name="'+name+'"]')!;
  const selected=Array.from({length:n},(_,i)=>new File(["fixture"+i],name+i+".jpg",{type:"image/jpeg"}));
  Object.defineProperty(input,"files",{configurable:true,writable:true,value:selected});
  await act(async()=>{input.dispatchEvent(new Event("change",{bubbles:true}));});
}
async function travel(go:()=>void){
  await act(async()=> {
    const event=new Promise(resolve=>window.addEventListener("popstate",resolve,{once:true}));
    go(); await event;
  });
}

it("preserves ten new files, one explicit library choice, a CPU override and an unsaved review through mode and history changes",async()=>{
  await open({projectId:"p2",modelId:"vehicle",imageIds:"one"});
  expect(button("Prediction Job").getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector("#quick-panel")?.hasAttribute("hidden")).toBe(true);
  expect(host.textContent).not.toContain("untrusted");
  const device = host.querySelector<HTMLOptionElement>("option[value=cuda]")!.parentElement as HTMLSelectElement;
  await act(async()=>{device.value="cpu";device.dispatchEvent(new Event("change",{bubbles:true}));});
  await files("images",10);
  expect(button("Start Prediction").disabled).toBe(false);
  await click("Quick Test");
  expect(location.search).toContain("mode=quick");
  expect(host.querySelector("#job-panel")?.hasAttribute("hidden")).toBe(true);
  expect(host.querySelectorAll("option[value=cuda]")).toHaveLength(1);
  expect(device.value).toBe("cpu");
  await files("test-image",1);
  expect(button("Run Quick Test").disabled).toBe(false);
  // JSDOM's DataTransfer fixture does not populate the browser's native FileList.
  // Dispatch the same form event after checking the actual selection and submit gate.
  expect(host.querySelector("#quick-panel li")?.textContent).toContain("test-image0.jpg");
  await act(async()=>{host.querySelector("#quick-panel form")!.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));});
  expect(vi.mocked(uploadFormData).mock.calls[0][1].get("modelId")).toBe("vehicle");
  expect(host.textContent).toContain("Unsaved result");
  await travel(()=>history.back());
  expect(button("Prediction Job").getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelectorAll('#job-panel input[type="checkbox"]:checked')).toHaveLength(1);
  expect(host.querySelectorAll("#job-panel li")).toHaveLength(10);
  await travel(()=>history.forward());
  expect(button("Quick Test").getAttribute("aria-pressed")).toBe("true");
  expect(host.textContent).toContain("Fixture overlay");
  expect(saved).toBe(false);
  await click("Save to Results");
  expect(host.querySelector('a[href="/results/q"]')).toBeTruthy();
  await click("Prediction Job");
  await click("Start Prediction");
  await click("Quick Test");
  await click("Prediction Job");
  const posts=api.mock.calls.filter(([url,init])=>url==="/api/jobs" && init?.method==="POST");
  expect(posts).toHaveLength(1);
  expect(JSON.parse(String(posts[0][1]?.body))).toMatchObject({modelId:"vehicle",projectId:"p2",configuration:{device:"cpu"},imageIds:["one",...Array.from({length:10},(_,i)=>"new"+i)]});
  expect(api.mock.calls.filter(([url])=>url.includes("engine/status"))).toHaveLength(1);
  expect(api.mock.calls.filter(([url,init])=>url.includes("/api/jobs/") && init?.method==="POST")).toHaveLength(0);
  expect(uploadFormData).toHaveBeenCalledTimes(2);
});

it("releases both modes after a confirmed missing Quick Test without resubmitting either draft", async () => {
  await open({ projectId: "p2", modelId: "vehicle" });
  await files("images", 2);
  await click("Quick Test");
  await files("test-image", 1);
  await files("test-image", 2);
  expect(host.querySelectorAll("#quick-panel li")).toHaveLength(1);
  expect(host.querySelector("#quick-panel li")?.textContent).toContain("test-image0.jpg");
  expect(button("Run Quick Test").disabled).toBe(false);
  api.mockResolvedValueOnce(Response.json({ code: "QUICK_NOT_FOUND" }, { status: 404 }));
  await act(async () => { host.querySelector("#quick-panel form")!.dispatchEvent(new Event("submit", {bubbles:true,cancelable:true})); });
  expect(host.querySelector("#quick-panel [role=alert]")?.textContent).toBeTruthy();
  expect(button("Run Quick Test").disabled).toBe(false);
  await click("Prediction Job");
  expect(button("Start Prediction").disabled).toBe(false);
  expect(host.querySelectorAll("#job-panel li")).toHaveLength(2);
  expect(uploadFormData).toHaveBeenCalledOnce();
  expect(api.mock.calls.filter(([,init])=>init?.method==="POST")).toHaveLength(0);
});

it("resolves a model-only Quick Test bookmark in Arabic and keeps the project and model when switching",async()=>{
  await open({modelId:"vehicle"},true,"ar");
  expect(button("اختبار سريع").getAttribute("aria-pressed")).toBe("true");
  expect(button("تشغيل الاختبار السريع").disabled).toBe(true);
  expect(document.documentElement.dir).toBe("rtl");
  await click("مهمة تنبؤ");
  expect(button("بدء التنبؤ").disabled).toBe(true);
  expect(location.search).toContain("projectId=p2");
  expect(location.search).toContain("modelId=vehicle");
  expect(host.querySelector("option[value=vehicle]:checked")).toBeTruthy();
  expect(uploadFormData).not.toHaveBeenCalled();
});

it("rejects incompatible model context and never selects a replacement silently",async()=>{
  await open({projectId:"p1",modelId:"vehicle",mode:"quick"});
  expect(button("Quick Test").getAttribute("aria-pressed")).toBe("true");
  expect(host.querySelector("option[value=vehicle]")).toBeNull();
  expect(host.querySelector("option[value=other]:checked")).toBeNull();
  expect(button("Run Quick Test").disabled).toBe(true);
});

it.each(["en","ar"] as const)("copies only the displayed YAML and recovers from a blocked clipboard (%s)",async locale=>{
  const copy=vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("blocked"));
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:copy}});
  await act(async()=>root.render(<LanguageProvider initialLocale={locale}><DatasetFormatGuide/></LanguageProvider>));
  const label=locale==="en"?"Copy data.yaml":"نسخ data.yaml";
  await click(label);
  expect(copy).toHaveBeenCalledWith(exampleYaml(true));
  expect(host.querySelectorAll("pre[dir=ltr]")).toHaveLength(2);
  expect(host.textContent).toContain(locale==="en"?"YAML copied":"نُسخ YAML");
  await act(async()=>host.querySelector<HTMLInputElement>("input")!.click());
  await click(label);
  expect(copy).toHaveBeenLastCalledWith(exampleYaml(false));
  expect(host.textContent).not.toContain("test/images");
  expect(host.textContent).toContain(locale==="en"?"Clipboard unavailable":"تعذر النسخ");
  await click("Roboflow");
  expect(host.textContent).toContain("train: ../train/images");
  expect(host.textContent).not.toContain("test: ../test/images");
  await act(async()=>host.querySelector<HTMLInputElement>("input")!.click());
  await click(label);
  expect(copy).toHaveBeenLastCalledWith(exampleYaml(true,true));
  expect(host.textContent).toContain("test: ../test/images");
});
