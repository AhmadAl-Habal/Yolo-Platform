import "dotenv/config";
import { open, mkdir } from "node:fs/promises";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url?.startsWith("file:")) throw new Error("DATABASE_URL must name a local SQLite file.");
const rawPath = decodeURIComponent(url.slice("file:".length).split("?")[0]);
if (!rawPath || rawPath === ":memory:") throw new Error("DATABASE_URL must name a persistent SQLite file.");

// SQLite URLs in Prisma are resolved relative to prisma/schema.prisma.
const database = path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), "prisma", rawPath);
await mkdir(path.dirname(database), { recursive: true });
try {
  const handle = await open(database, "wx");
  await handle.close();
  console.log("Created empty SQLite file for the first migration.");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  console.log("Existing SQLite file left untouched.");
}
