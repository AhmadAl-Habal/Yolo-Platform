import { describe, expect, it, vi } from "vitest";
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "fictional" } }) } } }));
vi.mock("@/server/db/client", () => ({ db: { job: { findUnique: async () => ({ id: "j" }) } } }));
vi.mock("@/server/ai/sync", () => ({ syncJob: async () => ({ id: "j", name: "fictional", type: "ANALYSIS", createdAt: new Date("2026-01-01"), error: "SECRET /private/path", artifactRefsJson: "{}", engine: { state: "failed", error: "OTHER_SECRET" } }) }));
import { GET } from "@/app/api/jobs/[id]/route";
describe("job summary API", () => {
  it("preserves failure state while withholding raw worker details", async () => {
    const response = await GET(new Request("http://localhost/api/jobs/j"), { params: Promise.resolve({ id: "j" }) });
    const body = await response.json();
    expect(response.status).toBe(200); expect(body.engine.state).toBe("failed");
    expect(JSON.stringify(body)).not.toMatch(/SECRET|private\/path/); expect(body.error).toContain("job failure");
  });
});
