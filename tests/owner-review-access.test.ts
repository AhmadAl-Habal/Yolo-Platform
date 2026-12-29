import { beforeEach, expect, it, vi } from "vitest";
import { initial } from "@/lib/training-presets";
import { prepareTraining } from "@/server/training/prepare";
import { GET } from "@/app/api/storage/diagnostics/route";

const mocks = vi.hoisted(() => ({
  access: vi.fn(), usage: vi.fn(), diagnostics: vi.fn(), trust: vi.fn(), preflight: vi.fn(),
  model: vi.fn(), project: vi.fn(), version: vi.fn(),
}));
vi.mock("@/server/management/access", () => ({managementAccess:mocks.access}));
vi.mock("@/server/storage/diagnostics", () => ({storageAreasUsage:mocks.usage,storageDiagnostics:mocks.diagnostics}));
vi.mock("@/server/models/readiness", () => ({verifyTrustedModel:mocks.trust}));
vi.mock("@/server/ai/client", () => ({aiEngine:{trainingPreflight:mocks.preflight}}));
vi.mock("@/server/db/client", () => ({db:{
  modelRecord:{findUnique:mocks.model},project:{findUnique:mocks.project},datasetVersion:{findUnique:mocks.version},
}}));

beforeEach(() => { vi.resetAllMocks(); });

it("rejects an unauthenticated scan and isolates usage counts from dry-run findings",async () => {
  const url="http://localhost/api/storage/diagnostics";
  mocks.access.mockResolvedValueOnce({error:new Response(null,{status:401})}).mockResolvedValue({session:{}});
  mocks.usage.mockResolvedValue({models:{bytes:12,files:1}});
  mocks.diagnostics.mockResolvedValue({areas:{},dryRun:true,missingEntries:[{code:"MISSING_MODEL",path:"example.pt"}],
    potentialOrphans:["unused.pt"],missing:["internal description"]});
  expect((await GET(new Request(url))).status).toBe(401);
  expect(mocks.usage).not.toHaveBeenCalled();
  const usage = await GET(new Request(url+"?scope=usage"));
  expect(await usage.json()).toEqual({areas:{models:{bytes:12,files:1}}});
  expect(mocks.diagnostics).not.toHaveBeenCalled();
  const scan=await GET(new Request(url));
  expect(scan.headers.get("cache-control")).toContain("no-store");
  expect(await scan.json()).toEqual({areas:{},dryRun:true,missingEntries:[{code:"MISSING_MODEL",path:"example.pt"}],potentialOrphans:["unused.pt"]});
  mocks.diagnostics.mockRejectedValueOnce(new Error("internal path"));
  const failed=await GET(new Request(url));
  expect(failed.status).toBe(500);
  expect(await failed.json()).toEqual({code:"STORAGE_SCAN_FAILED"});
});

it("passes only the trusted checkpoint to the engine and never substitutes official weights",async () => {
  mocks.project.mockResolvedValue({id:"cars",status:"ACTIVE"});
  mocks.version.mockResolvedValue({id:"ds",storageKey:"cars/data",status:"READY",dataset:{projectId:"cars"}});
  const model={id:"owner",status:"VALIDATED",projectId:"cars",architecture:"yolo11s",artifactKey:"cars/trained.pt"};
  mocks.model.mockResolvedValue(model);
  mocks.trust.mockResolvedValue({ready:true});
  mocks.preflight.mockResolvedValue({ready:true,errors:[]});
  const selection={projectId:"cars",datasetVersionId:"ds",sourceModelId:"owner",configuration:{
    ...initial,architecture:"yolo11s",init_mode:"custom",base_model_id:"yolo11n",source_model_key:"other.pt"}};
  await prepareTraining(selection);
  expect(mocks.model).toHaveBeenCalledWith({where:{id:"owner"}});
  expect(mocks.trust).toHaveBeenCalledWith(model);
  expect(mocks.preflight.mock.calls[0][0].configuration).toMatchObject({
    init_mode:"custom",base_model_id:null,source_model_key:"cars/trained.pt",architecture:"yolo11s",
  });
  mocks.trust.mockResolvedValue({ready:false,code:"MODEL_ARTIFACT_MISSING"});
  await expect(prepareTraining(selection)).rejects.toMatchObject({code:"MODEL_ARTIFACT_MISSING"});
  mocks.model.mockResolvedValue({...model,projectId:"different"});
  await expect(prepareTraining(selection)).rejects.toMatchObject({code:"CUSTOM_MODEL_UNAVAILABLE"});
  expect(mocks.preflight).toHaveBeenCalledOnce();
});
