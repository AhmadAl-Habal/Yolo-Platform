import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

const names = new Set(["results.png", "confusion_matrix.png", "confusion_matrix_normalized.png", "BoxPR_curve.png", "BoxP_curve.png", "BoxR_curve.png", "BoxF1_curve.png"]);
export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, name } = await params;
  if (!names.has(name)) return NextResponse.json({ error: "Unknown plot" }, { status: 404 });
  const model = await db.modelRecord.findUnique({ where: { id } });
  if (!model) return NextResponse.json({ error: "Model not found" }, { status: 404 });
  try { const notes = JSON.parse(model.notes ?? "{}"); if (!/^[A-Za-z0-9_-]+$/.test(notes.runKey)) throw new Error("Missing run"); const root = path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? "storage/files", "runs", notes.runKey); const split = new URL(request.url).searchParams.get("split"); if (split !== null && split !== "val" && split !== "test") throw new Error("Invalid split"); const bytes = await readFile(path.join(root, split ? `evaluation-${split}` : "", name)); return new NextResponse(bytes, { headers: { "content-type": "image/png", "cache-control": "private, max-age=300" } }); }
  catch { return NextResponse.json({ error: "Plot unavailable" }, { status: 404 }); }
}
