import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { storagePath } from "@/server/storage/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request); if (access.error) return access.error;
  const version = await db.datasetVersion.findUnique({ where: { id: (await params).id } });
  if (!version) return NextResponse.json({ error: "Dataset version not found." }, { status: 404 });
  try {
    const archive = await readFile(path.join(/* turbopackIgnore: true */ storagePath("datasets", version.storageKey), "original-archive.zip"));
    return new NextResponse(archive, { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="dataset-v${version.version}.zip"`, "cache-control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "The exact original archive was not retained for this earlier import. Extracted images and annotations remain available." }, { status: 404 }); }
}
