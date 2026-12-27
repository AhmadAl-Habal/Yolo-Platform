import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), trusted: vi.fn(), job: vi.fn(), project: vi.fn(), sync: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: mocks.session }, $context: Promise.resolve({ isTrustedOrigin: mocks.trusted }) } }));
vi.mock("@/server/db/client", () => ({ db: { job: { findUnique: mocks.job }, project: { findUnique: mocks.project } } }));
vi.mock("@/server/ai/sync", () => ({ syncJob: mocks.sync }));
vi.mock("@/server/quick-test", () => ({ quickTestConfig: () => ({ modelId: "fictional", imageIds: [], saved: false }), isTemporaryQuickTest: () => false }));
vi.mock("@/server/knowledge/linking", () => ({ identifierMatch: vi.fn(), knowledgeForPredictions: vi.fn(), modelClassColors: vi.fn(), snapshotPredictions: vi.fn() }));

import { GET as poll, PATCH as save } from "@/app/api/quick-tests/[id]/route";
import { POST as link } from "@/app/api/knowledge/links/route";
import { GET as knowledgeGet, POST as knowledgePost } from "@/app/api/projects/[id]/knowledge/route";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { knowledgeActionError } from "@/lib/i18n-knowledge";
import { viewerErrorKey, viewerText } from "@/lib/i18n-viewer";

const ctx = { params: Promise.resolve({ id: "fictional" }) };
const req = (method = "GET", origin = "http://localhost:3000") => new Request("http://localhost:3000/api/test", { method, headers: { origin, "content-type": "application/json" }, ...(method === "GET" ? {} : { body: "{}" }) });
const secret = "fixture-secret C:\\private\\file.pt";

describe("safe workflow failure categories", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue({ user: { id: "fixture" } }); mocks.trusted.mockReturnValue(true); mocks.job.mockResolvedValue({ id: "fictional", configurationJson: "{}" }); mocks.project.mockResolvedValue({ id: "fictional" }); vi.spyOn(console, "error").mockImplementation(() => {}); });

  it("keeps authorization and origin checks on polling and save", async () => {
    mocks.session.mockResolvedValueOnce(null);
    const unauthorized = await poll(req(), ctx);
    expect(unauthorized.status).toBe(401); expect((await unauthorized.json()).code).toBe("AUTH_REQUIRED");
    mocks.trusted.mockReturnValue(false);
    const forbidden = await save(req("PATCH"), ctx);
    expect(forbidden.status).toBe(403); expect((await forbidden.json()).code).toBe("ORIGIN_UNTRUSTED");
    expect(mocks.job).not.toHaveBeenCalled();
  });

  it("does not expose unexpected polling or save exceptions", async () => {
    mocks.sync.mockRejectedValue(new Error(secret));
    for (const [response, code] of [[await poll(req(), ctx), "QUICK_POLL_FAILED"], [await save(req("PATCH"), ctx), "QUICK_SAVE_FAILED"]] as const) {
      const body = await response.json(); expect(response.status).toBe(500); expect(body.code).toBe(code); expect(JSON.stringify(body)).not.toContain(secret);
    }
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });

  it("classifies Knowledge Base read, action and link failures without leaking exception text", async () => {
    mocks.project.mockRejectedValue(new Error(secret));
    mocks.job.mockRejectedValue(new Error(secret));
    for (const [response, code] of [[await knowledgeGet(req(), ctx), "KNOWLEDGE_LOAD_FAILED"], [await knowledgePost(req("POST"), ctx), "KNOWLEDGE_ACTION_FAILED"], [await link(req("POST")), "KNOWLEDGE_LINK_FAILED"]] as const) {
      const body = await response.json(); expect(response.status).toBe(500); expect(body.code).toBe(code); expect(JSON.stringify(body)).not.toContain(secret);
    }
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });

  it("provides language-aware messages for coded failures", () => {
    expect(jobErrorMessageKey("QUICK_SAVE_FAILED")).toBe("quickSaveFailed");
    expect(knowledgeActionError("ar", "AUTH_REQUIRED", "fallback")).toContain("الدخول");
    expect(knowledgeActionError("en", "KNOWLEDGE_LOAD_FAILED", "fallback")).toContain("load");
    expect(viewerText("ar", viewerErrorKey("ORIGIN_UNTRUSTED")!)).toContain("موثوق");
  });
});
