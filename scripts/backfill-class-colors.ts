import "dotenv/config";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { db } from "@/server/db/client";
import { resolveClassColors } from "@/lib/class-colors";

const url = process.env.DATABASE_URL;
if (!url?.startsWith("file:")) throw new Error("DATABASE_URL must reference a local SQLite database.");
const rawPath = decodeURIComponent(url.slice(5).split("?")[0]);
if (!rawPath || rawPath === ":memory:") throw new Error("A persistent SQLite database is required.");
const database = path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), "prisma", rawPath);

try {
  const classes = await db.objectClass.findMany();
  const colors = resolveClassColors(classes);
  const updates = classes.filter((item) => item.color.toLowerCase() !== colors.get(item.id));
  if (!updates.length) {
    console.log("Class colors already distinct; no database changes needed.");
  } else {
    const backupRoot = path.resolve(process.cwd(), "storage", "backups");
    await mkdir(backupRoot, { recursive: true });
    const backup = path.join(backupRoot, `class-colors-${new Date().toISOString().replaceAll(":", "-")}.db`);
    const sqlite = new Database(database, { readonly: true, fileMustExist: true });
    try { await sqlite.backup(backup); } finally { sqlite.close(); }
    await db.$transaction(updates.map((item) => db.objectClass.update({ where: { id: item.id }, data: { color: colors.get(item.id)! } })));
    console.log(`Assigned distinct colors to ${updates.length} existing classes. SQLite backup: ${backup}`);
  }
} finally { await db.$disconnect(); }
