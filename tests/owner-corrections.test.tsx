// @vitest-environment jsdom
import { act, type AnchorHTMLAttributes } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ResultsList } from "@/components/results-list";
import { LanguageProvider } from "@/components/language-provider";
import { translate } from "@/lib/i18n";
import { JobHistory } from "@/components/job-history";
import { YoloExport } from "@/components/yolo-export";
import { QuickTestLink } from "@/components/quick-test-link";
import { NavigationCard } from "@/components/ui/navigation-card";

const navigate = vi.hoisted(()=>vi.fn());
vi.mock("next/link",()=>({ default: ({href,onNavigate,...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {onNavigate?:unknown})=>{
  void onNavigate;
  return <a {...props} href={href} onClick={event=>{event.preventDefault();navigate(href);}}/>;
}}));
let host:HTMLDivElement, root:Root;
beforeEach(()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  host=document.createElement("div"); document.body.append(host); root=createRoot(host);
  vi.clearAllMocks();
  // JSDOM lacks native dialog methods. Simulate the open/close contract only.
  Object.defineProperties(HTMLDialogElement.prototype,{
    showModal:{configurable:true,value(this:HTMLDialogElement){this.open=true;}},
    close:{configurable:true,value(this:HTMLDialogElement){this.open=false;this.dispatchEvent(new Event("close"));}},
  });
});
afterEach(()=>{
  act(()=>root.unmount()); host.remove();
  Reflect.deleteProperty(HTMLDialogElement.prototype,"showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype,"close"); vi.restoreAllMocks(); vi.unstubAllGlobals();
});
const item={id:"j",project:"Fleet",projectId:"p",name:"Test run",storedName:"Test run",model:"Vehicles",
  modelMetadata:{name:"Vehicles",architecture:"yolo11n",createdAt:"2026-01-01"},quickModelId:"m",state:"COMPLETED",
  archived:false,createdAt:"2026-01-01",images:3,detections:2,duration:2,classes:["vehicle"]};
const click=(selector:string)=>act(async()=>host.querySelector<HTMLElement>(selector)!.click());

it.each(["en","ar"] as const)("groups dates and separates body clicks, quick links, export and delete in %s",async locale=>{
  await act(async()=>root.render(<LanguageProvider initialLocale={locale}><ResultsList items={[item]}/></LanguageProvider>));
  const dates=host.querySelectorAll(".filter-toolbar .date-field");
  expect(dates).toHaveLength(2);
  expect(dates[0].querySelector("span")?.textContent).toBe(translate(locale,"uiFrom"));
  expect(dates[1].querySelector("span")?.textContent).toBe(translate(locale,"resultsTo"));
  for(const field of dates) expect(field.querySelector("input[type=date]")?.getAttribute("dir")).toBe("ltr");
  const link=host.querySelector<HTMLAnchorElement>("article a[data-card-primary]")!;
  link.focus(); expect(document.activeElement).toBe(link);
  await click("article p");
  expect(navigate).toHaveBeenCalledExactlyOnceWith("/results/j");
  await click("article a[data-card-primary]");
  expect(navigate).toHaveBeenCalledTimes(2);
  await click('article a[href^="/quick-test"]');
  expect(navigate).toHaveBeenLastCalledWith("/quick-test?modelId=m&projectId=p");
  await click("article [aria-haspopup=dialog]");
  expect(host.querySelector("dialog[open]")?.textContent).toContain(translate(locale,"exportPseudo"));
  await click("dialog input[type=checkbox]");
  expect(host.querySelector("dialog")?.textContent).toContain(translate(locale,"uiHeldOutTest"));
  await click("dialog button:first-child");
  expect(host.querySelector("dialog")).toBeNull();
  await click("article details summary");
  const remove=Array.from(host.querySelectorAll("details button")).find(b=>b.textContent===translate(locale,"modelDelete")) as HTMLButtonElement;
  act(()=>remove.click());
  expect(host.querySelector('[role="alertdialog"]')).not.toBeNull();
  await click('[role="presentation"]');
  expect(navigate).toHaveBeenCalledTimes(3);
  expect(host.querySelector("a a, a button,button a,button button")).toBeNull();
});
it("handles text selection and independent inputs without dispatching a second click",async()=>{
  const preview=vi.fn();
  await act(async()=>root.render(<NavigationCard><button data-card-primary onClick={preview}>Preview</button>
    <label><input type="checkbox"/>Select</label><span>filename.jpg</span><details><summary>Details</summary></details></NavigationCard>));
  const selected=window.getSelection()!;
  selected.selectAllChildren(host.querySelector("span")!);
  await click("article span");
  selected.removeAllRanges();
  await click("label"); await click("summary");
  expect(host.querySelector("input")?.checked).toBe(true);
  expect(preview).not.toHaveBeenCalled();
  await click("span");
  expect(preview).toHaveBeenCalledOnce();
});
it("opens training details from the card while Inspect Logs remains inline",async()=>{
  const log=vi.fn(async()=>Response.json({log:"fixture",nextLogOffset:1}));
  vi.stubGlobal("fetch",log);
  await act(async()=>root.render(<JobHistory title="Training" items={[{...item,type:"TRAINING",resultModelId:"m",startedAt:null,finishedAt:null,error:null,progress:100,configurationJson:"{}"}]}/>));
  await click("article");
  expect(navigate).toHaveBeenCalledExactlyOnceWith("/training-jobs/j");
  await click("article button[aria-controls]");
  expect(log).toHaveBeenCalledOnce();
  expect(navigate).toHaveBeenCalledOnce();
  expect(host.querySelector('a[href^="/quick-test"]')).toBeTruthy();
});
it("blocks unavailable shortcuts and shows single-image limits, localized failures and a single download request",async()=>{
  let finish!:(response:Response)=>void;
  const send=vi.fn(()=>new Promise<Response>(resolve=>{finish=resolve;}));
  vi.stubGlobal("fetch",send);
  await act(async()=>root.render(<LanguageProvider initialLocale="ar"><QuickTestLink modelId="ineligible"/><YoloExport jobId="q" count={1}/></LanguageProvider>));
  expect(host.querySelector("a")).toBeNull();
  await click("[aria-haspopup=dialog]");
  expect(host.textContent).toContain(translate("ar","exportSingle"));
  expect(host.querySelector("dialog input")).toBeNull();
  const download=host.querySelector<HTMLButtonElement>("dialog button:last-child")!;
  act(()=>{download.click();download.click();});
  expect(download.disabled).toBe(true);
  expect(send).toHaveBeenCalledOnce();
  await act(async()=>finish(Response.json({code:"SOURCE_UNAVAILABLE",error:"private-path"},{status:422})));
  expect(host.textContent).toContain(translate("ar","exportMissing"));
  expect(host.textContent).not.toContain("private-path");
  expect(download.disabled).toBe(false);
  const start=vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
  vi.stubGlobal("URL",{createObjectURL:vi.fn(()=>"blob:fixture"),revokeObjectURL:vi.fn()});
  act(()=>download.click());
  await act(async()=>finish(new Response("fixture",{headers:{"Content-Type":"application/zip"}})));
  expect(start).toHaveBeenCalledOnce();
  expect(host.textContent).toContain(translate("ar","exportSent"));
});
