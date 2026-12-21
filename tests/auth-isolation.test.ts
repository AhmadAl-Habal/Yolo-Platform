import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, describe, expect, it, vi } from "vitest";

const databaseFile = path.join(process.cwd(), "storage", `auth-test-${randomUUID()}.db`);
const databaseUrl = `file:${databaseFile.replace(/\\/g, "/")}`;
let loaded = false;
async function loadAuth(allowBootstrap: boolean) { process.env.DATABASE_URL = databaseUrl; process.env.BETTER_AUTH_SECRET = "test-secret-with-more-than-thirty-two-characters"; process.env.ALLOW_INITIAL_ADMIN_CREATION = allowBootstrap ? "true" : "false"; vi.resetModules(); return import("@/server/auth"); }

afterAll(async () => { const { db } = await import("@/server/db/client"); await db.$disconnect(); await rm(databaseFile, { force: true }); });
describe("authentication in an isolated database", () => {
  it("authenticates, persists sessions, rejects invalid credentials and disables public registration", async () => {
    if (!loaded) { const sql = await readFile(path.join(process.cwd(), "prisma", "migrations", "20261214230000_init", "migration.sql"), "utf8"); const database = new Database(databaseFile); database.exec(sql); database.close(); loaded = true; }
    const { auth: bootstrap } = await loadAuth(true); await bootstrap.api.signUpEmail({ body: { name: "Test Administrator", email: "admin@test.local", password: "a-very-long-test-password" } });
    const { auth } = await loadAuth(false); await expect(auth.api.signUpEmail({ body: { name: "Other", email: "other@test.local", password: "another-long-password" } })).rejects.toBeDefined();
    await expect(auth.api.signInEmail({ body: { email: "admin@test.local", password: "wrong-password" } })).rejects.toBeDefined();
    const signedIn = await auth.api.signInEmail({ returnHeaders: true, body: { email: "admin@test.local", password: "a-very-long-test-password", rememberMe: true } }); const cookie = signedIn.headers.get("set-cookie"); expect(cookie).toBeTruthy();
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookie ?? "" }) }); expect(session?.user.email).toBe("admin@test.local");
    await auth.api.signOut({ headers: new Headers({ cookie: cookie ?? "" }) }); const cleared = await auth.api.getSession({ headers: new Headers({ cookie: cookie ?? "" }) }); expect(cleared).toBeNull();
  });
});
