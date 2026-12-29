import { readyModelProjects } from "@/server/models/quick-test";
import { open, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { storagePath } from "@/server/storage/service";

import { rawMetrics, csvDownload } from "@/server/evaluation/raw-metrics";
import { parseTrainingCsv } from "@/lib/evaluation-data";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request); if (access.error) return access.error;
  const id = (await params).id;
  const job = await db.job.findUnique({ where: { id } });
  if (!job || job.type !== "TRAINING") return NextResponse.json({ code: "JOB_NOT_FOUND", error: "Training job not found." }, { status: 404 });
  const config = JSON.parse(job.configurationJson);
  const refs = JSON.parse(job.artifactRefsJson ?? "{}");
  const runKey = typeof refs.runKey === "string" ? refs.runKey : typeof config.resume_run_key === "string" && config.resume_run_key ? config.resume_run_key : `job-${id}`;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(runKey)) return NextResponse.json({ code: "RUN_REFERENCE_INVALID", error: "Invalid run reference." }, { status: 400 });
  let run: Record<string, unknown> | null = refs.run ?? null;
  if (!run) try { run = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ storagePath("runs", runKey), "run.json"), "utf8")); } catch { /* run not created yet */ }
  const csv = await rawMetrics(runKey);
  if (new URL(request.url).searchParams.get("download") === "results.csv") return csvDownload(csv);
  const metrics = csv ? parseTrainingCsv(csv.toString("utf8")) : [];
  let lastGpuMemoryBytes: number | null = null;
  try { const progress = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ storagePath("runs", runKey), "progress.json"), "utf8"));
    if (typeof progress.gpuMemoryBytes === "number") lastGpuMemoryBytes = progress.gpuMemoryBytes;
  } catch { /* no GPU sample yet */ }
  const logPath = path.join(/* turbopackIgnore: true */ storagePath("engine-jobs", id), "worker.log");
  const supplied = Number(new URL(request.url).searchParams.get("logOffset") ?? 0);
  let log = "", nextLogOffset = 0;
  try {
    const size = (await stat(logPath)).size;
    const offset = Number.isSafeInteger(supplied) && supplied >= 0 && supplied <= size ? supplied : 0;
    const start = offset === 0 ? Math.max(0, size - 16000) : offset;
    const count = Math.min(16000, size - start);
    const file = await open(logPath, "r");
    try { const bytes = Buffer.alloc(count); const result = await file.read(bytes, 0, count, start); log = bytes.subarray(0, result.bytesRead).toString("utf8"); nextLogOffset = start + result.bytesRead; }
    finally { await file.close(); }
  } catch { /* no worker log yet */ }
  let quickProjectId: string | null | undefined;
  if (job.state === "COMPLETED" && typeof refs.modelId === "string" && new URL(request.url).searchParams.has("checkModel")) {
    const ready = await readyModelProjects([refs.modelId]);
    quickProjectId = ready.get(refs.modelId) === job.projectId ? job.projectId : null;
  }
  return NextResponse.json({ quickProjectId, metrics, hasRawMetrics: !!csv, log, nextLogOffset, runKey, lastGpuMemoryBytes, configuration: config, resultModelId: typeof refs.modelId === "string" ? refs.modelId : null,
    validation: refs.validation ?? null, test: refs.test ?? null, run });
}
