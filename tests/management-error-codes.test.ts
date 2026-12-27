import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), trusted: vi.fn(), sourceFind: vi.fn(), sourceLookup: vi.fn(), imageFind: vi.fn(), imageUpdate: vi.fn(), jobFind: vi.fn(), updateProject: vi.fn(), deleteProject: vi.fn(), submit: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: m.session }, $context: Promise.resolve({ isTrustedOrigin: m.trusted }) } }));
vi.mock("@/server/management/access", () => ({ managementAccess: async () => ({ session: { user: { id: "fictional" } } }) }));
vi.mock("@/server/db/client", () => ({ db: { imageSource: { findUnique: m.sourceFind, update: vi.fn(), findFirst: m.sourceLookup }, libraryImage: { findUnique: m.imageFind, update: m.imageUpdate }, job: { findUnique: m.jobFind } } }));
vi.mock("@/server/projects/service", () => ({ ProjectServiceError: class extends Error { constructor(public code: string, message: string) { super(message); } }, updateProject: m.updateProject, deleteProject: m.deleteProject, archiveProject: vi.fn(), restoreProject: vi.fn(), projectDependencies: vi.fn() }));
vi.mock("@/app/api/jobs/route", () => ({ POST: m.submit }));
vi.mock("@/server/jobs/display-name", () => ({ jobDisplayName: () => "Fictional job" }));
import { PATCH as projectPatch, DELETE as projectDelete } from "@/app/api/projects/[id]/route";
import { ProjectServiceError } from "@/server/projects/service";
import { PATCH as sourcePatch } from "@/app/api/sources/[id]/route";
import { GET as imageGet, PATCH as imagePatch } from "@/app/api/images/[id]/route";
import { POST as retry } from "@/app/api/jobs/[id]/retry/route";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { translate } from "@/lib/i18n";

const ctx = { params: Promise.resolve({ id: "fictional" }) };
const req = (method = "PATCH", body: unknown = {}) => new Request("http://localhost/api/test", { method, headers: { origin: "http://localhost", "content-type": "application/json" }, body: JSON.stringify(body) });
const secret = "fixture-secret C:\\private\\model.pt";
describe("management error codes", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.spyOn(console, "error").mockImplementation(() => {}); m.session.mockResolvedValue({ user: { id: "fictional" } }); m.trusted.mockReturnValue(true); });
  it("preserves origin checks and classifies project dependency failures", async () => {
    m.trusted.mockReturnValueOnce(false); const forbidden = await projectPatch(req(), ctx);
    expect(forbidden.status).toBe(403); expect((await forbidden.json()).code).toBe("ORIGIN_UNTRUSTED");
    m.deleteProject.mockRejectedValue(new ProjectServiceError("PROJECT_HAS_DEPENDENCIES", "Project has associated resources."));
    const blocked = await projectDelete(req("DELETE", { confirmName: "Fictional" }), ctx);
    expect(blocked.status).toBe(409); expect((await blocked.json()).code).toBe("PROJECT_HAS_DEPENDENCIES");
  });
  it("does not expose unexpected project and image exceptions", async () => {
    m.updateProject.mockRejectedValue(new Error(secret));
    const project = await projectPatch(req("PATCH", { name: "Fictional" }), ctx);
    expect(project.status).toBe(500); expect(JSON.stringify(await project.json())).not.toContain(secret);
    m.imageFind.mockResolvedValue({ id: "fictional", projectId: "p" }); m.imageUpdate.mockRejectedValue(new Error(secret));
    const image = await imagePatch(req("PATCH", { displayName: "Example" }), ctx);
    expect(image.status).toBe(500); expect((await image.json()).code).toBe("IMAGE_ACTION_FAILED");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });
  it("classifies invalid source input and active job retries", async () => {
    m.sourceFind.mockResolvedValue({ id: "fictional" });
    const source = await sourcePatch(req("PATCH", { name: "" }), ctx);
    expect(source.status).toBe(400); expect((await source.json()).code).toBe("SOURCE_FIELDS_INVALID");
    m.jobFind.mockResolvedValue({ state: "RUNNING" });
    const active = await retry(req("POST"), ctx);
    expect(active.status).toBe(409); expect((await active.json()).code).toBe("JOB_RETRY_ACTIVE"); expect(m.submit).not.toHaveBeenCalled();
  });
  it("rejects cross-project image sources and malformed historical retry settings", async () => {
    m.imageFind.mockResolvedValue({ id: "fictional", projectId: "project-a" }); m.sourceLookup.mockResolvedValue(null);
    const image = await imagePatch(req("PATCH", { sourceId: "project-b-source" }), ctx);
    expect(image.status).toBe(400); expect((await image.json()).code).toBe("IMAGE_SOURCE_INVALID"); expect(m.imageUpdate).not.toHaveBeenCalled();
    m.jobFind.mockResolvedValue({ state: "COMPLETED", configurationJson: "{" });
    const badConfig = await retry(req("POST"), ctx);
    expect(badConfig.status).toBe(422); expect((await badConfig.json()).code).toBe("JOB_RETRY_CONFIG_INVALID"); expect(m.submit).not.toHaveBeenCalled();
  });
  it("does not expose an invalid image storage reference", async () => {
    m.imageFind.mockResolvedValue({ projectId: "p", storageKey: "other/private.jpg" });
    const response = await imageGet(new Request("http://localhost/api/image"), ctx);
    const body = await response.json(); expect(response.status).toBe(422); expect(body.code).toBe("IMAGE_REFERENCE_INVALID"); expect(JSON.stringify(body)).not.toContain("private.jpg");
  });
  it("maps representative errors in both languages", () => {
    const key = jobErrorMessageKey("IMAGE_REFERENCED")!;
    expect(translate("en", key)).toContain("Archive"); expect(translate("ar", key)).toContain("أرشفها");
    expect(jobErrorMessageKey("JOB_RETRY_CONFIG_INVALID")).toBe("historyRetryConfigSafe");
  });
});
