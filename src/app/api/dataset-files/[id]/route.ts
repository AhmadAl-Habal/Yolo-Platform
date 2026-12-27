import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { approvedDatasetImage } from "@/server/datasets/explorer";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const version = await db.datasetVersion.findUnique({ where: { id: (await params).id } });
  if (!version) return NextResponse.json({ error: "Dataset version not found." }, { status: 404 });
  try {
    const target = await approvedDatasetImage(version, new URL(request.url).searchParams.get("path") ?? "");
    if (!target) return NextResponse.json({ error: "Image is not in an authorized dataset split." }, { status: 403 });
    const extension = path.extname(target).toLowerCase();
    const mime = extension === ".png" ? "image/png" : extension === ".webp" ? "image/webp" : extension === ".bmp" ? "image/bmp" : "image/jpeg";
    return new NextResponse(await readFile(target), { headers: { "content-type": mime, "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" } });
  } catch { return NextResponse.json({ error: "Dataset image is unavailable." }, { status: 404 }); }
}
