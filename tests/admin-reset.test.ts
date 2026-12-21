import { randomBytes, randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import Database from "better-sqlite3";
import { afterAll, describe, expect, it, vi } from "vitest";

const root = process.cwd();
const file = path.join(root, "storage", `admin-reset-test-${randomUUID()}.db`);
const databaseUrl = `file:${file.replace(/\\/g, "/")}`;
const oldEmail = `old-${randomBytes(6).toString("hex")}@local.test`;
const newEmail = `new-${randomBytes(6).toString("hex")}@local.test`;
const oldPassword = randomBytes(24).toString("hex");
const newPassword = randomBytes(24).toString("hex");
let backupFile: string | undefined;

async function authModules(allowBootstrap: boolean) {
  process.env.DATABASE_URL = databaseUrl;
  process.env.BETTER_AUTH_SECRET = "isolated-admin-reset-test-secret-over-32-characters";
  process.env.ALLOW_INITIAL_ADMIN_CREATION = allowBootstrap ? "true" : "false";
  vi.resetModules();
  const [{ auth }, { db }] = await Promise.all([import("@/server/auth"), import("@/server/db/client")]);
  return { auth, db };
}

function runReset(email: string, password: string) {
  const command = process.platform === "win32" ? "cmd.exe" : "npm";
  const args = process.platform === "win32" ? ["/d", "/s", "/c", "npm.cmd run admin:reset"] : ["run", "admin:reset"];
  return spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl, BETTER_AUTH_URL: "http://localhost:3000", ALLOW_INITIAL_ADMIN_CREATION: "false", ADMIN_EMAIL: email, ADMIN_PASSWORD: password },
    encoding: "utf8",
  });
}

afterAll(async () => {
  const { db } = await authModules(false);
  await db.$disconnect();
  await rm(file, { force: true });
  if (backupFile) await rm(backupFile, { force: true });
});

describe("administrator credential reset", () => {
  it("preserves identity and data, backs up SQLite, revokes sessions, and verifies Better Auth login", async () => {
    const sqlite = new Database(file);
    for (const migration of ["20261214230000_init", "20261214205631_phase2_platform_core", "20261214215942_phase3_job_foundation"]) {
      sqlite.exec(await readFile(path.join(root, "prisma", "migrations", migration, "migration.sql"), "utf8"));
    }
    sqlite.close();

    const { auth: bootstrap, db } = await authModules(true);
    const emptyReset = runReset(newEmail, newPassword);
    expect(emptyReset.status).toBe(1);
    expect(await db.user.count()).toBe(0);
    const created = await bootstrap.api.signUpEmail({ body: { name: "Test Administrator", email: oldEmail, password: oldPassword } });
    const administratorId = created.user.id;
    await db.user.update({ where: { id: administratorId }, data: { role: "ADMIN" } });
    const project = await db.project.create({ data: { name: "Preserved project", slug: `reset-${randomUUID()}` } });
    await db.activity.create({ data: { projectId: project.id, actorId: administratorId, action: "test-preserved" } });
    const previous = await bootstrap.api.signInEmail({ returnHeaders: true, body: { email: oldEmail, password: oldPassword } });
    const previousCookie = previous.headers.get("set-cookie");
    expect(previousCookie).toBeTruthy();
    expect(await db.session.count({ where: { userId: administratorId } })).toBeGreaterThan(0);

    const invalid = runReset(newEmail, "short");
    expect(invalid.status).toBe(1);
    expect(invalid.stdout + invalid.stderr).not.toContain(oldPassword);
    expect(invalid.stdout + invalid.stderr).not.toContain(newPassword);
    expect((await db.user.findUniqueOrThrow({ where: { id: administratorId } })).email).toBe(oldEmail);

    const otherUser = await db.user.create({ data: { id: randomUUID(), name: "Other user", email: newEmail, emailVerified: false } });
    const collision = runReset(newEmail, newPassword);
    expect(collision.status).toBe(1);
    expect((await db.user.findUniqueOrThrow({ where: { id: administratorId } })).email).toBe(oldEmail);
    await db.user.delete({ where: { id: otherUser.id } });

    const reset = runReset(newEmail, newPassword);
    expect(reset.status).toBe(0);
    expect(reset.stdout + reset.stderr).not.toContain(oldPassword);
    expect(reset.stdout + reset.stderr).not.toContain(newPassword);
    const match = reset.stdout.match(/Pre-change SQLite backup: (.+\.db)/);
    expect(match).toBeTruthy();
    backupFile = match![1].trim();
    const backup = new Database(backupFile, { readonly: true, fileMustExist: true });
    expect(backup.pragma("quick_check", { simple: true })).toBe("ok");
    expect(backup.prepare("SELECT email FROM User WHERE id = ?").get(administratorId)).toEqual({ email: oldEmail });
    expect((backup.prepare("SELECT COUNT(*) AS count FROM Session WHERE userId = ?").get(administratorId) as { count: number }).count).toBeGreaterThan(0);
    backup.close();

    const current = await db.user.findUniqueOrThrow({ where: { id: administratorId } });
    expect(current).toMatchObject({ id: administratorId, email: newEmail, role: "ADMIN", name: "Test Administrator" });
    expect(await db.project.findUnique({ where: { id: project.id } })).not.toBeNull();
    expect(await db.activity.findFirst({ where: { actorId: administratorId, action: "test-preserved" } })).not.toBeNull();
    expect(await db.session.count({ where: { userId: administratorId } })).toBe(0);

    const { auth } = await authModules(false);
    expect(await auth.api.getSession({ headers: new Headers({ cookie: previousCookie ?? "" }) })).toBeNull();
    await expect(auth.api.signInEmail({ body: { email: oldEmail, password: oldPassword } })).rejects.toBeDefined();
    await expect(auth.api.signInEmail({ body: { email: newEmail, password: oldPassword } })).rejects.toBeDefined();
    const signedIn = await auth.api.signInEmail({ body: { email: newEmail, password: newPassword } });
    expect(signedIn.user.id).toBe(administratorId);
    await expect(auth.api.signUpEmail({ body: { name: "Another user", email: `blocked-${randomUUID()}@local.test`, password: newPassword } })).rejects.toBeDefined();
  }, 20_000);
});
