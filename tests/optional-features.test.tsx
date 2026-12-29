// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Sources from "@/app/(platform)/image-sources/page";
import { ImageLibraryGallery } from "@/components/image-library-gallery";
import { CatalogForm } from "@/components/catalog-form";
import { ImageOrganizer } from "@/components/image-organizer";
import { RecentActivity } from "@/components/recent-activity";
import { StorageScan } from "@/components/storage-scan";
import { TrainingArtifact } from "@/components/training-artifact";
import { featureKeys, knowledgePreference } from "@/components/optional-features";
import { LanguageProvider } from "@/components/language-provider";
import { AppShell } from "@/components/app-shell";
import Settings from "@/app/(platform)/[section]/page";
import Knowledge from "@/app/(platform)/knowledge-base/page";
import Project from "@/app/(platform)/projects/[id]/page";
import { formatCount, translate } from "@/lib/i18n";

vi.mock("next/image", () => ({ default: ({ src }: { src: string }) => <span data-image={src}/> }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("next/navigation", () => ({ usePathname: () => "/projects/cars", useRouter: () => ({}) }));
vi.mock("@/components/sign-out-button", () => ({ SignOutButton: () => null }));
vi.mock("@/server/projects/service", () => ({ projectDependencies: async () => ({ models: 1, datasets: 0, images: 0, fields: 7, knowledgeEntries: 1, knowledgeAssociations: 0 }) }));
vi.mock("@/server/models/readiness", () => ({ verifyTrustedModel: async () => ({ ready: true }) }));
vi.mock("@/server/evaluation/load", () => ({ loadEvaluationModels: async () => [] }));
vi.mock("@/server/db/client", () => ({ db: {
  project: {
    findMany: async () => [{ id: "cars", name: "Cars" }],
    findUnique: async () => ({ id: "cars", name: "Cars", createdAt: new Date(), status: "ACTIVE", jobs: [], datasets: [],
      models: [{ name: "Santu", architecture: "yolo11n", id: "model", createdAt: new Date() }] }),
  },
  imageSource: { findMany: async () => [{ id: "source", name: "North camera", project: {name:"Cars"}, status:"ACTIVE", _count: {images: 37} }] },
  activity: { findFirst: async () => null },
} }));

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  localStorage.removeItem(knowledgePreference);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); localStorage.removeItem(knowledgePreference);
  delete document.documentElement.dataset.theme; vi.unstubAllGlobals(); vi.restoreAllMocks();
  Object.values(featureKeys).forEach(key => localStorage.removeItem(key));
});

it.each(["en", "ar"] as const)("guards both menus, overview and a bookmarked record through preference changes (%s)", async locale => {
  const send = vi.fn(async (url: string) => Response.json(url.endsWith("?record=demo")
    ? { id: "demo", name: "Demo vehicle", identifier: "BBX3499", values: {}, createdAt: "2026-12-01", updatedAt: "2026-12-02" }
    : { fields: [], records: [], recordChoices: [], classes: [], total: 0, page: 1, pageSize: 20, associations: [] }));
  vi.stubGlobal("fetch", send);
  const settings = await Settings({ params: Promise.resolve({ section: "settings" }) });
  const page = await Knowledge({ searchParams: Promise.resolve({ project: "cars", record: "demo" }) });
  const project = await Project({ params: Promise.resolve({ id: "cars" }) });
  const view = <LanguageProvider initialLocale={locale}><AppShell userName="QA">
    {settings}<div id="direct">{page}</div><div id="overview">{project}</div>
  </AppShell></LanguageProvider>;
  const toggle = () => host.querySelector<HTMLButtonElement>('[role="switch"]')!;
  const menus = () => host.querySelectorAll('nav a[href^="/knowledge-base"]');
  const checkOff = () => {
    expect(toggle().getAttribute("aria-checked")).toBe("false");
    expect(menus()).toHaveLength(0);
    expect(host.querySelector("#direct a")?.getAttribute("href")).toBe("/settings");
    expect(host.querySelector("#direct select")).toBeNull();
    expect(host.querySelector("#overview")!.textContent).not.toMatch(/knowledge base|linked records|قاعدة المعرفة/i);
    expect(host.querySelector('#overview a[href^="/analysis-jobs"]')).toBeTruthy();
    expect(host.querySelector('#overview a[href^="/quick-test"]')).toBeTruthy();
  };
  document.documentElement.dataset.theme = locale === "ar" ? "dark" : "light";
  await act(async () => root.render(view));
  expect(document.documentElement.dir).toBe(locale === "ar" ? "rtl" : "ltr");
  expect(host.textContent).toContain(translate(locale, "knowledgeIntegration"));
  checkOff(); expect(send).not.toHaveBeenCalled();
  await act(async () => toggle().click());
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  expect(host.querySelector<HTMLInputElement>('#direct input[value="Demo vehicle"]')).toBeTruthy();
  expect(toggle().getAttribute("aria-checked")).toBe("true");
  expect(menus()).toHaveLength(2);
  expect(host.querySelector('#overview a[href="/knowledge-base?project=cars"]')).toBeTruthy();
  expect(host.querySelector<HTMLSelectElement>("#direct select")?.value).toBe("cars");
  expect(host.querySelector("#overview")!.textContent).toContain(translate(locale, "overviewKnowledge"));
  expect(renderToStaticMarkup(view)).not.toContain('href="/knowledge-base');
  await act(async () => root.render(null));
  await act(async () => root.render(view));
  expect(menus()).toHaveLength(2);
  await act(async () => toggle().click());
  checkOff();
  expect(document.documentElement.dataset.theme).toBe(locale === "ar" ? "dark" : "light");
  await act(async () => root.render(null));
  await act(async () => root.render(view));
  checkOff();
  localStorage.setItem(knowledgePreference, "on");
  act(() => { window.dispatchEvent(new StorageEvent("storage", { key: knowledgePreference })); });
  expect(menus()).toHaveLength(2);
  localStorage.removeItem(knowledgePreference);
  act(() => { window.dispatchEvent(new Event("pageshow")); });
  checkOff();
});

it("fails closed when site storage is blocked and gives actionable feedback", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  const page = await Settings({ params: Promise.resolve({ section: "settings" }) });
  await act(async () => root.render(page));
  const toggle = host.querySelector<HTMLButtonElement>('[role="switch"]')!;
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("site storage");
});

it.each(["en","ar"] as const)("keeps all four switches independent, persistent and safe on first render (%s)",async locale => {
  const send = vi.fn(async () => Response.json({ areas:{}, dryRun:true, missingEntries:[{code:"MISSING_MODEL",path:"missing.pt"}],potentialOrphans:["models/unreferenced.pt"] }));
  vi.stubGlobal("fetch", send);
  const settings = await Settings({params: Promise.resolve({section:"settings"})});
  const content = <LanguageProvider initialLocale={locale}><AppShell userName="QA">
    {settings}<div id="sources">{await Sources()}</div>
    <RecentActivity items={[{id:"1",action:"catalog.source.created",detail:"Source audit entry",project:null,createdAt:new Date()}]}/>
    <StorageScan/><TrainingArtifact url="/technical/results.png"/>
  </AppShell></LanguageProvider>;
  const switches = () => [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
  const state = () => switches().map(input => input.getAttribute("aria-checked"));
  const change = (index:number) => act(async () => switches()[index].click());
  const remount = async () => {
    await act(async () => root.render(null));
    await act(async () => root.render(content));
  };
  const off = () => {
    expect(state()).toEqual(["false","false","false","false"]);
    expect(host.querySelectorAll('nav a[href="/image-sources"]')).toHaveLength(0);
    expect(host.querySelectorAll('nav a[href="/images"]')).toHaveLength(2);
    expect(host.querySelector("#sources a")?.getAttribute("href")).toBe("/settings");
    expect(host.textContent).not.toMatch(/North camera|Source audit entry|missing.pt|unreferenced.pt/);
    expect(host.textContent).not.toContain(translate(locale,"plotTraining"));
    expect(host.querySelector("[data-image]")).toBeNull();
  };
  await remount(); off(); expect(send).not.toHaveBeenCalled();
  await change(1);
  expect(send).toHaveBeenCalledOnce();
  expect(host.textContent).toContain("missing.pt");
  expect(host.textContent).toContain("models/unreferenced.pt");
  expect(host.textContent).toContain(translate(locale,"storageDiagnostics"));
  await change(2); await change(3);
  expect(state()).toEqual(["false","true","true","true"]);
  expect(renderToStaticMarkup(content)).not.toMatch(/North camera|missing.pt|Source audit entry|unreferenced.pt/);
  await remount();
  expect(state()).toEqual(["false","true","true","true"]);
  expect(host.querySelectorAll('nav a[href="/image-sources"]')).toHaveLength(2);
  expect(host.textContent).toContain("North camera");
  expect(host.querySelector("#sources")?.textContent).toContain(`${formatCount(37, locale)} ${translate(locale,"labelImages")}`);
  expect(host.textContent).toContain("Source audit entry");
  const plot = [...host.querySelectorAll("summary")].find(s => s.textContent === translate(locale,"plotTraining"))!.parentElement as HTMLDetailsElement;
  expect(plot.open).toBe(false); expect(host.querySelector("[data-image]")).toBeNull();
  await act(async () => { plot.open = true; plot.dispatchEvent(new Event("toggle")); });
  expect(host.querySelector('[data-image="/technical/results.png"]')).toBeTruthy();
  expect(host.querySelector("a[download='results.png']")).toBeTruthy();
  await change(2); expect(host.querySelector("[data-image]")).toBeNull();
  await change(1); await change(3); off();
  const total = send.mock.calls.length;
  await remount(); off(); expect(send.mock.calls).toHaveLength(total);
});

it("ignores a hidden source filter and preserves the source on an image rename",async () => {
  const settings = await Settings({params: Promise.resolve({section:"settings"})});
  const images = ["North camera","South camera"].map((source,i) => ({
    source,id:String(i),fileName:i+".jpg",projectId:"p",projectName:"QA",width:64,height:64,bytes:1200,createdAt:"2026-01-01",
  }));
  const original = structuredClone(images);
  vi.spyOn(window,"prompt").mockReturnValue("Renamed");
  const send = vi.fn<(url:string, init:RequestInit) => Promise<Response>>().mockResolvedValue(Response.json({code:"REQUEST_FAILED"},{status:409}));
  vi.stubGlobal("fetch",send);
  await act(async () => root.render(<>{settings}<ImageOrganizer sources={[{id:"s",name:"North camera",description:null,project:"QA",archived:false,images:1}]} batches={[]}/><ImageLibraryGallery images={images}/></>));
  const toggle = host.querySelector<HTMLButtonElement>("#"+featureKeys.sources)!;
  expect(host.textContent).not.toContain("North camera");
  await act(async () => toggle.click());
  const filter=host.querySelector<HTMLSelectElement>('select[aria-label="Filter by source"]')!;
  await act(async () => { filter.value="North camera";filter.dispatchEvent(new Event("change",{bubbles:true})); });
  expect(host.querySelectorAll("article")).toHaveLength(1);
  await act(async () => toggle.click());
  expect(host.querySelectorAll("article")).toHaveLength(2);
  expect(host.textContent).not.toContain("North camera");
  expect(host.querySelector('select[aria-label="Filter by source"]')).toBeNull();
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>("article button")].find(el => el.textContent==="Rename")!.click());
  expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({displayName:"Renamed"});
  expect(images).toEqual(original);
  await act(async () => toggle.click());
  expect(host.textContent).toContain("North camera");
});

it("scopes the library upload selector to the chosen project and omits hidden form data", async () => {
  const settings = await Settings({params: Promise.resolve({section:"settings"})});
  const projects = [{id:"first",name:"First"},{id:"second",name:"Second"}];
  const sources = projects.map(p => ({projectId:p.id,name:p.name+" camera",id:"src-"+p.id}));
  await act(async () => root.render(<>{settings}<CatalogForm projects={projects} kind="images" uploadSources={sources}/></>));
  const toggle = host.querySelector<HTMLButtonElement>("#"+featureKeys.sources)!;
  const form = host.querySelector<HTMLFormElement>('form:has(select[name="projectId"])')!;
  const project = form.querySelector<HTMLSelectElement>('select[name="projectId"]')!;
  const choose = (value:string) => act(() => { project.value=value; project.dispatchEvent(new Event("change",{bubbles:true})); });
  choose("first");
  expect(new FormData(form).has("sourceId")).toBe(false);
  await act(async () => toggle.click());
  expect(form.textContent).toContain("First camera");
  expect(form.textContent).not.toContain("Second camera");
  form.querySelector<HTMLSelectElement>('select[name="sourceId"]')!.value = "src-first";
  expect(new FormData(form).get("sourceId")).toBe("src-first");
  choose("second");
  expect(new FormData(form).get("sourceId")).toBe("");
  expect(form.textContent).not.toContain("First camera");
  await act(async () => toggle.click());
  expect(new FormData(form).has("sourceId")).toBe(false);
  expect(project.value).toBe("second");
});
