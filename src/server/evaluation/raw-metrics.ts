import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { authorizedStoredFile, storagePath } from "@/server/storage/service";

export async function rawMetrics(runKey: unknown) {
  if (typeof runKey !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(runKey)) return null;
  try {
    const file = await authorizedStoredFile("runs", runKey, "results.csv");
    const runs = await realpath(/* turbopackIgnore: true */ path.dirname(storagePath("runs", runKey)));
    // Reject run directory junctions and file aliases, even to another valid run.
    if (file !== path.join(runs, runKey, "results.csv")) return null;
    const bytes = await readFile(/* turbopackIgnore: true */ file);
    return bytes.length ? bytes : null;
  } catch { return null; }
}

export function csvDownload(bytes: Awaited<ReturnType<typeof rawMetrics>>) {
  if (!bytes) return Response.json({ code: "METRICS_UNAVAILABLE" }, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="results.csv"',
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}
