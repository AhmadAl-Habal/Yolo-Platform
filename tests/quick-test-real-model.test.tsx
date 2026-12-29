// @vitest-environment jsdom
import Database from "better-sqlite3";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PredictionPage } from "@/components/prediction-page";
import { QuickTestLink } from "@/components/quick-test-link";
import { readyModelProjects } from "@/server/models/quick-test";

const data=vi.hoisted(()=>({model:{},project:{}}));
vi.mock("@/server/db/client",()=>({db:{
  modelRecord:{findMany:async()=>[data.model]},project:{findMany:async()=>[data.project]},
  libraryImage:{findMany:async()=>[]},job:{findMany:async()=>[]},
}}));
vi.mock("@/server/jobs/history",()=>({jobHistory:async()=>[]}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock("next/link",()=>({default:({href,children}:{href:string;children:ReactNode})=><a href={href}>{children}</a>}));

// Optional local acceptance. The only workspace reads are the model reference,
// the original artifact, and its trusted manifest. No upload or inference.
it.skipIf(!process.env.LOCALVISION_REVIEW_DB)("opens a real trusted model shortcut with its own project and ready single-image control",async()=>{
  const sqlite=new Database(process.env.LOCALVISION_REVIEW_DB!,{readonly:true,fileMustExist:true});
  try {
    const model=sqlite.prepare(`SELECT m.*,p.name AS projectName FROM ModelRecord m
      JOIN Project p ON m.projectId=p.id WHERE p.status='ACTIVE' AND m.status='VALIDATED'
      AND m.archivedAt IS NULL AND m.artifactKey IS NOT NULL
      ORDER BY CASE WHEN m.name LIKE '%Santu%' THEN 0 ELSE 1 END,m.createdAt DESC LIMIT 1`).get() as {
        id:string; projectId:string; projectName:string; createdAt:number|string
      };
    data.model={...model,createdAt:new Date(model.createdAt)};
    data.project={id:model.projectId,name:model.projectName};
    const ready=await readyModelProjects([model.id]);
    expect(ready.get(model.id)).toBe(model.projectId);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json({health:{status:"ready"},classes:[],disabled:true,images:[]})));
    const host=document.createElement("div");
    const root=createRoot(host);
    try{
      await act(async()=>root.render(<QuickTestLink modelId={model.id} projectId={ready.get(model.id)}/>));
      const url=new URL(host.querySelector("a")!.href);
      expect(url.pathname).toBe("/quick-test");
      const studio=await PredictionPage({quick:true,query:Object.fromEntries(url.searchParams)});
      await act(async()=>root.render(studio));
      expect(host.querySelector("#quick-panel")?.hasAttribute("hidden")).toBe(false);
      const selected=Array.from(host.querySelectorAll<HTMLOptionElement>("option:checked")).map(option=>option.value);
      expect(selected).toContain(model.id);
      expect(selected).toContain(model.projectId);
      const input=host.querySelector<HTMLInputElement>('#quick-panel input[type=file]')!;
      expect(input.multiple).toBe(false);
      expect(input.matches(":disabled")).toBe(false);
    } finally { act(()=>root.unmount());vi.unstubAllGlobals(); }
  } finally {sqlite.close();}
});
