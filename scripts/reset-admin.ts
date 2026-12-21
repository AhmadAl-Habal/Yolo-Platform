import "dotenv/config";
import { randomUUID } from "node:crypto";
import { access, mkdir, realpath } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";

class ResetError extends Error {}

const input = z.object({
  ADMIN_EMAIL: z.string().trim().email().transform((email) => email.toLowerCase()),
  ADMIN_PASSWORD: z.string().min(12).max(128),
}).safeParse(process.env);

if (!input.success) {
  console.error("Set ADMIN_EMAIL to a valid email and ADMIN_PASSWORD to 12–128 characters.");
  process.exit(1);
}
const credentials = input.data;
process.env.ALLOW_INITIAL_ADMIN_CREATION = "false";

function databaseFile(): string {
  const url = process.env.DATABASE_URL;
  if (!url?.startsWith("file:") || /[?#]/.test(url)) {
    throw new ResetError("DATABASE_URL must be a local SQLite file URL without parameters.");
  }
  const file = url.slice("file:".length);
  if (!file || file === ":memory:") throw new ResetError("A persistent SQLite database is required.");
  return path.resolve(path.dirname(path.resolve("prisma/schema.prisma")), file);
}

async function backupDatabase(file: string): Promise<string> {
  const directory = path.join(path.dirname(file), "backups");
  await mkdir(directory, { recursive: true });
  const destination = path.join(directory, `${path.parse(file).name}-admin-reset-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}.db`);
  const source = new Database(file, { readonly: true, fileMustExist: true });
  try {
    await source.backup(destination);
  } finally {
    source.close();
  }
  const saved = new Database(destination, { readonly: true, fileMustExist: true });
  try {
    if (saved.pragma("quick_check", { simple: true }) !== "ok") throw new ResetError("SQLite backup integrity check failed.");
  } finally {
    saved.close();
  }
  return destination;
}

async function main(): Promise<void> {
  const file = await realpath(databaseFile());
  await access(file);
  const [{ db }, { auth }] = await Promise.all([
    import("../src/server/db/client"),
    import("../src/server/auth"),
  ]);
  try {
    const administrators = await db.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (administrators.length !== 1) throw new ResetError("Expected exactly one existing administrator; no credentials were changed.");
    const administratorId = administrators[0].id;
    const accounts = await db.account.findMany({ where: { userId: administratorId, providerId: "credential" }, select: { id: true, password: true } });
    if (accounts.length !== 1 || !accounts[0].password) throw new ResetError("Expected one administrator credential account; no credentials were changed.");
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = credentials;
    const collision = await db.user.findUnique({ where: { email: ADMIN_EMAIL }, select: { id: true } });
    if (collision && collision.id !== administratorId) throw new ResetError("The supplied email belongs to another user; no credentials were changed.");

    const passwordHash = await hashPassword(ADMIN_PASSWORD);
    const backup = await backupDatabase(file);
    console.log(`Pre-change SQLite backup: ${backup}`);
    await db.$transaction(async (transaction) => {
      await transaction.user.update({ where: { id: administratorId }, data: { email: ADMIN_EMAIL } });
      await transaction.account.update({ where: { id: accounts[0].id }, data: { password: passwordHash } });
      await transaction.session.deleteMany({ where: { userId: administratorId } });
    });

    try {
      const signedIn = await auth.api.signInEmail({ body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
      if (signedIn.user.id !== administratorId) throw new ResetError("Unexpected administrator identity.");
    } catch {
      throw new ResetError("New administrator credentials could not be verified; the pre-change backup is available.");
    } finally {
      // Better Auth creates a session during verification; leave all sessions revoked.
      await db.session.deleteMany({ where: { userId: administratorId } });
    }
    console.log(`Administrator credentials updated and verified. Sessions invalidated. Backup: ${backup}`);
  } finally {
    await db.$disconnect();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof ResetError ? error.message : "Administrator reset failed. Check the pre-change backup before retrying.");
  process.exitCode = 1;
}
