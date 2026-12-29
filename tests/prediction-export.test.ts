import { beforeAll, afterAll, it, expect, vi } from "vitest";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import { fixtures } from "./fixture-images";
import { validateYoloZip } from "@/server/datasets/yolo";
import { exportCounts } from "@/lib/yolo-export";

let allowed = true;
vi.mock("next/headers",()=>({headers:async()=>new Headers()}));
vi.mock("@/server/auth",()=>({auth:{api:{getSession:async()=>allowed ? {user:{}} : null},$context:{isTrustedOrigin:(s:string)=>s==="http://localhost"}}}));
const files = fixtures.map(value => Buffer.from(value,"base64"));
const digest = (value:Buffer)=>createHash("sha256").update(value).digest("hex");
const mapping = [{index:0,name:"vehicle"},{index:1,name:"license-plate"}];
const images = files.map((_,index)=>({
  imageId:"photo"+index, width:48,height:36, identifierObservations:[{owner:"private-info"}],
  detections:index===1?[]:[{classIndex:index===2?0:1,className:mapping[index===2?0:1].name,boxPixelsXYXY:index===2?[0,0,48,36]:[12,9,36,27]}],
}));
let root:string;
let db: typeof import("@/server/db/client").db;
let GET: typeof import("@/app/api/jobs/[id]/yolo/route").GET;
const get = (id:string,test=false) => GET(new Request("http://localhost/yolo?test="+Number(test)),{params:Promise.resolve({id})});
async function seed(id:string,items=images,quick=false) {
  return db.job.create({data:{id,projectId:"demo",type:"ANALYSIS",state:"COMPLETED",
    configurationJson: JSON.stringify({modelId:"source",imageIds:items.map(i=>i.imageId),...(quick ? {quickTest:true,saved:false}:{})}),
    artifactRefsJson: JSON.stringify({predictions:{images:items},...(!quick?{modelManifest:{classMapping:mapping}}:{}),links:{record:"private-info"}})}});
}
beforeAll(async()=>{
  root = await mkdtemp(path.join(os.tmpdir(),"lv-export-"));
  const filename=path.join(root,"qa.db");
  const sqlite=new Database(filename);
  for (const folder of (await readdir("prisma/migrations",{withFileTypes:true})).filter(f=>f.isDirectory()).map(f=>f.name).sort()) {
    sqlite.exec(await readFile(path.join("prisma/migrations",folder,"migration.sql"),"utf8"));
  }
  sqlite.close();
  vi.stubEnv("DATABASE_URL","file:"+filename.replaceAll("\\","/"));
  vi.stubEnv("STORAGE_ROOT",root);
  ({db}=await import("@/server/db/client"));
  ({GET}=await import("@/app/api/jobs/[id]/yolo/route"));
  for (const id of ["demo","elsewhere"]) await db.project.create({data:{id,name:id,slug:id}});
  await db.modelRecord.create({data:{id:"source",projectId:"demo",name:"Fixture",format:"PYTORCH",version:"1",classMappingJson:JSON.stringify(mapping)}});
  await mkdir(path.join(root,"images","demo"),{recursive:true});
  for (const [i,file] of files.entries()){
    await writeFile(path.join(root,"images","demo",i+".jpg"),file);
    await db.libraryImage.create({data:{id:"photo"+i,projectId:"demo",fileName:"private-info.jpg",storageKey:"demo/"+i+".jpg",hash:digest(file),mimeType:"image/jpeg",width:48,height:36,bytes:file.length}});
  }
  await seed("batch");
  await seed("quick",images.slice(0,1),true);
});
afterAll(async()=>{
  await db?.$disconnect();
  vi.unstubAllEnvs();
  if(root) await rm(root,{force:true,recursive:true});
});

it("round trips actual exported bytes through the multipart importer with class IDs, backgrounds and disjoint originals",async()=>{
  const before=await db.job.findMany();
  const response=await get("batch",true);
  expect(response.status).toBe(200);
  expect(response.headers.get("x-yolo-counts")).toBe('{"train":1,"valid":1,"test":1}');
  const bytes=Buffer.from(await response.arrayBuffer());
  expect(Buffer.from(await (await get("batch",true)).arrayBuffer())).toEqual(bytes);
  const zip=new AdmZip(bytes);
  expect(zip.getEntries()).toHaveLength(7);
  const seen=new Set<number>();
  for (const entry of zip.getEntries()){
    expect(entry.entryName).not.toContain("private-info");
    expect(entry.getData().includes("private-info")).toBe(false);
    if(!entry.entryName.endsWith(".jpg")) continue;
    const i=files.findIndex(b=>b.equals(entry.getData()));
    expect(i).toBeGreaterThanOrEqual(0);
    seen.add(i);
    const label=entry.entryName.replace("/images/","/labels/").replace(".jpg",".txt");
    expect(zip.getEntry(label)).toBeTruthy();
    expect(zip.readAsText(label).trim()).toBe(["1 0.5 0.5 0.5 0.5","","0 0.5 0.5 1 1"][i]);
  }
  expect(seen.size).toBe(3);
  expect(validateYoloZip(bytes)).toMatchObject({issues:[],names:["vehicle","license-plate"],summary:{negativeImages:1,objectCount:2,splitCounts:{train:1,val:1,test:1}}});
  const form=new FormData();
  form.set("name","Pseudo labels");
  form.set("archive",new File([Uint8Array.from(bytes)],"predictions.zip"));
  const {POST}=await import("@/app/api/projects/[id]/datasets/import/route");
  const imported=await POST(new Request("http://localhost/import",{method:"POST",headers:{origin:"http://localhost"},body:form}),{params:Promise.resolve({id:"demo"})});
  expect(imported.status).toBe(201);
  const {version}=await imported.json();
  expect(version.status).toBe("READY");
  expect(JSON.parse(version.classMappingJson)).toEqual(mapping);
  if(process.env.LOCALVISION_DATASET_PYTHON){
    const output=execFileSync(process.env.LOCALVISION_DATASET_PYTHON,["-B","-c",`
import io,sys,zipfile
from localvision_ai.datasets import load_dataset
from pathlib import Path
assert zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).testzip() is None
root=Path(sys.argv[1])
info=load_dataset(root/"data.yaml",root)
assert info.names==["vehicle","license-plate"]
print(sum(info.image_counts.values()),sum(info.annotation_counts.values()))
`,path.join(root,"datasets",version.storageKey)],{input:bytes,env:{...process.env,PYTHONPATH:path.resolve("ai/src")}});
    expect(output.toString().trim()).toBe("3 2");
  }
  expect(await db.job.findMany()).toEqual(before);
  for(const [i,image] of files.entries()) expect(await readFile(path.join(root,"images","demo",i+".jpg"))).toEqual(image);
});
it("exports a temporary single image without a fictitious split or an implicit save",async()=>{
  const response=await get("quick",true);
  const zip=new AdmZip(Buffer.from(await response.arrayBuffer()));
  expect(zip.getEntries().map(e=>e.entryName).sort()).toEqual(["data.yaml","train/images/image_0001.jpg","train/labels/image_0001.txt"]);
  expect(zip.readAsText("data.yaml")).toMatch(/pseudo-labels.*\n# Single example/);
  expect(zip.readAsText("data.yaml")).not.toMatch(/^(val|test):/m);
  expect(zip.readFile("train/images/image_0001.jpg")).toEqual(files[0]);
  expect(zip.readAsText("train/labels/image_0001.txt").trim()).toBe("1 0.5 0.5 0.5 0.5");
  expect(JSON.parse((await db.job.findUniqueOrThrow({where:{id:"quick"}})).configurationJson).saved).toBe(false);
  expect(exportCounts(10,false)).toEqual({train:8,valid:2,test:0});
  expect(exportCounts(10,true)).toEqual({train:7,valid:2,test:1});
  expect(validateYoloZip(Buffer.from(await (await get("batch")).arrayBuffer())).summary.splitCounts).toEqual({train:2,val:1});
});
it("rejects unauthorized, incomplete, malformed and cross-project jobs without leaking paths",async()=>{
  allowed=false;
  try {expect((await get("batch")).status).toBe(401);} finally {allowed=true;}
  await seed("unfinished");
  await db.job.update({where:{id:"unfinished"},data:{state:"RUNNING"}});
  expect((await get("unfinished")).status).toBe(404);
  for(const [i,change] of [{classIndex:9},{className:"wrong"},{boxPixelsXYXY:[-1,2,3,4]},{boxPixelsXYXY:[10,10,10,12]}].entries()){
    await seed("bad"+i,[{...images[0],detections:[{...images[0].detections[0],...change}]}]);
    expect(await (await get("bad"+i)).json()).toEqual({code:"INVALID_LABELS"});
  }
  await db.libraryImage.create({data:{id:"other",projectId:"elsewhere",storageKey:"demo/0.jpg",fileName:"private-info.jpg",hash:digest(files[0]),mimeType:"image/jpeg",width:48,height:36,bytes:files[0].length}});
  await seed("foreign",[{...images[0],imageId:"other"}]);
  expect(await (await get("foreign")).json()).toEqual({code:"SOURCE_UNAVAILABLE"});
  await db.libraryImage.update({where:{id:"other"},data:{projectId:"demo",hash:"changed",storageKey:"demo/missing.jpg"}});
  expect(await (await get("foreign")).json()).toEqual({code:"SOURCE_UNAVAILABLE"});
});
