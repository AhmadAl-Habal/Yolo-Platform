import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { csvDownload, rawMetrics } from "@/server/evaluation/raw-metrics";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await auth.api.getSession({ headers: await headers() })) return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
  const model = await db.modelRecord.findUnique({ where: { id: (await params).id }, select: { status: true, notes: true } });
  if (model?.status !== "VALIDATED") return csvDownload(null);
  let runKey: unknown;
  try { runKey = JSON.parse(model.notes ?? "{}")?.runKey; } catch { return csvDownload(null); }
  return csvDownload(await rawMetrics(runKey));
}
