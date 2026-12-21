import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, name } = await params;
  const job = await db.job.findUnique({ where: { id } });
  if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED" || !job.artifactRefsJson) return NextResponse.json({ error: "Result unavailable" }, { status: 404 });
  try {
    const refs = JSON.parse(job.artifactRefsJson);
    const image = refs.predictions?.images?.find((item: { annotatedKey?: string }) => item.annotatedKey?.split("/").at(-1) === name);
    const parts = image?.annotatedKey?.split("/");
    if (!parts || parts.length !== 3 || parts[0] !== id || parts[2] !== name || !/^[a-zA-Z0-9_-]+\.png$/.test(name)) throw new Error("Unknown result image");
    const file = path.join(storagePath("analysis", parts[0], parts[1]), name);
    return new NextResponse(await readFile(file), { headers: { "content-type": "image/png", "cache-control": "private, max-age=300" } });
  } catch { return NextResponse.json({ error: "Result image unavailable" }, { status: 404 }); }
}
