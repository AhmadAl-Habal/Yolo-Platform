import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdir, realpath } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";

const url = process.env.DATABASE_URL;
if (!url?.startsWith("file:") || /[?#]/.test(url)) throw new Error("A persistent local SQLite DATABASE_URL is required.");
const name = decodeURIComponent(url.slice(5));
if (!name || name === ":memory:") throw new Error("A persistent local SQLite database is required.");
const sourcePath = await realpath(path.resolve("prisma", name));
const backupDir = path.join(path.dirname(sourcePath), "backups");
await mkdir(backupDir, { recursive: true });
const backupPath = path.join(backupDir, `${path.parse(sourcePath).name}-platform-management-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}.db`);
const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
try { await source.backup(backupPath); } finally { source.close(); }
const backup = new Database(backupPath, { readonly: true, fileMustExist: true });
try {
  if (backup.pragma("quick_check", { simple: true }) !== "ok") throw new Error("Backup integrity check failed.");
} finally { backup.close(); }
console.log(`Verified SQLite backup: ${backupPath}`);
