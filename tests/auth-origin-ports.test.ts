import { afterEach, describe, expect, it, vi } from "vitest";
const original = { secret: process.env.BETTER_AUTH_SECRET, url: process.env.BETTER_AUTH_URL };
afterEach(() => { if (original.secret === undefined) delete process.env.BETTER_AUTH_SECRET; else process.env.BETTER_AUTH_SECRET = original.secret; if (original.url === undefined) delete process.env.BETTER_AUTH_URL; else process.env.BETTER_AUTH_URL = original.url; vi.resetModules(); });
describe("configured local development origins", () => {
  it("accepts only the configured loopback port and keeps unrelated origins blocked", async () => {
    process.env.BETTER_AUTH_SECRET = "fictional-test-secret-longer-than-32-characters";
    process.env.BETTER_AUTH_URL = "http://localhost:3001";
    vi.resetModules(); const { auth } = await import("@/server/auth"); const ctx = await auth.$context;
    expect(ctx.isTrustedOrigin("http://localhost:3001")).toBe(true);
    expect(ctx.isTrustedOrigin("http://127.0.0.1:3001")).toBe(true);
    expect(ctx.isTrustedOrigin("http://localhost:3000")).toBe(false);
    expect(ctx.isTrustedOrigin("https://localhost:3001")).toBe(false);
    expect(ctx.isTrustedOrigin("http://untrusted.invalid")).toBe(false);
  });
});
