import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { storagePath } from "@/server/storage/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request); if (access.error) return access.error;
  const job = await db.job.findUnique({ where: { id: (await params).id } });
  if (!job) return NextResponse.json({ code: "JOB_NOT_FOUND", error: "Job not found." }, { status: 404 });
  const files: Record<string, string> = {};
  for (const name of ["status.json", "worker.log"] as const) try { files[name] = (await readFile(path.join(/* turbopackIgnore: true */ storagePath("engine-jobs", job.id), name), "utf8")).slice(-100_000); } catch { /* optional */ }
  let refs: Record<string, unknown> = {}; try { refs = JSON.parse(job.artifactRefsJson ?? "{}"); } catch { /* older result */ }
  const runKey = typeof refs.runKey === "string" && /^[A-Za-z0-9_-]+$/.test(refs.runKey) ? refs.runKey : null;
  if (runKey) for (const name of ["results.csv", "progress.json"] as const) try { files[name] = (await readFile(path.join(/* turbopackIgnore: true */ storagePath("runs", runKey), name), "utf8")).slice(-100_000); } catch { /* optional */ }
  return NextResponse.json({ files, code: Object.keys(files).length ? null : "NO_LOGS", message: Object.keys(files).length ? null : "No worker log or training history is available for this job." });
}
