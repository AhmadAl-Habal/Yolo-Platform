import { readFile, rm } from "node:fs/promises";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { authorizedStoredFile } from "@/server/storage/service";

type Context = { params: Promise<{ id: string }> };
const edit = z.object({ displayName: z.string().trim().min(1).max(255).nullable().optional(), archived: z.boolean().optional(), sourceId: z.string().nullable().optional(), batchId: z.string().nullable().optional() }).strict();
export async function GET(request: Request, context: Context) {
  try {
  const access = await managementAccess(request); if (access.error) return access.error;
  const image = await db.libraryImage.findUnique({ where: { id: (await context.params).id } });
  if (!image) return NextResponse.json({ code: "IMAGE_NOT_FOUND", error: "Image not found." }, { status: 404 });
  const [projectId, fileName, extra] = image.storageKey.split("/");
  if (extra || projectId !== image.projectId || !/^[A-Za-z0-9_.-]+$/.test(fileName ?? "")) return NextResponse.json({ code: "IMAGE_REFERENCE_INVALID", error: "Invalid image reference." }, { status: 422 });
  try {
    const body = await readFile(await authorizedStoredFile("images", projectId, fileName));
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(body), { headers: { "content-type": image.mimeType, "content-disposition": download ? `attachment; filename="${image.fileName.replace(/["\\\r\n]/g, "_")}"` : "inline", "cache-control": "private, max-age=300" } });
  } catch { return NextResponse.json({ code: "IMAGE_FILE_UNAVAILABLE", error: "Image file unavailable." }, { status: 404 }); }
  } catch { console.error("Image load failed", { category: "IMAGE_ACTION_FAILED" }); return NextResponse.json({ code: "IMAGE_ACTION_FAILED", error: "Could not load the image." }, { status: 500 }); }
}
export async function PATCH(request: Request, context: Context) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await context.params).id;
  const image = await db.libraryImage.findUnique({ where: { id } });
  if (!image) return NextResponse.json({ code: "IMAGE_NOT_FOUND", error: "Image not found." }, { status: 404 });
  const parsed = edit.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "IMAGE_FIELDS_INVALID", error: "Review the image name, source and batch." }, { status: 400 });
  if (parsed.data.sourceId && !await db.imageSource.findFirst({ where: { id: parsed.data.sourceId, projectId: image.projectId } })) return NextResponse.json({ code: "IMAGE_SOURCE_INVALID", error: "Choose a source in this project." }, { status: 400 });
  if (parsed.data.batchId && !await db.imageBatch.findFirst({ where: { id: parsed.data.batchId, projectId: image.projectId } })) return NextResponse.json({ code: "IMAGE_BATCH_INVALID", error: "Choose a batch in this project." }, { status: 400 });
  const { archived, ...fields } = parsed.data;
  return NextResponse.json(await db.libraryImage.update({ where: { id }, data: { ...fields, archivedAt: archived === undefined ? undefined : archived ? new Date() : null } }));
  } catch { console.error("Image update failed", { category: "IMAGE_ACTION_FAILED" }); return NextResponse.json({ code: "IMAGE_ACTION_FAILED", error: "Could not update the image." }, { status: 500 }); }
}
export async function DELETE(request: Request, context: Context) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await context.params).id;
  const image = await db.libraryImage.findUnique({ where: { id } });
  if (!image) return NextResponse.json({ code: "IMAGE_NOT_FOUND", error: "Image not found." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  if (body.confirmName !== (image.displayName || image.fileName)) return NextResponse.json({ code: "IMAGE_CONFIRM_REQUIRED", error: "Confirm the exact displayed image name." }, { status: 400 });
  const references = await db.job.count({ where: { projectId: image.projectId, OR: [{ configurationJson: { contains: id } }, { artifactRefsJson: { contains: id } }] } });
  if (references) return NextResponse.json({ code: "IMAGE_REFERENCED", error: `Image is referenced by ${references} jobs or saved results. Archive it instead.` }, { status: 409 });
  await db.libraryImage.delete({ where: { id } });
  const remaining = await db.libraryImage.count({ where: { storageKey: image.storageKey } });
  if (!remaining) {
    const [projectId, fileName, extra] = image.storageKey.split("/");
    if (!extra && projectId === image.projectId && /^[A-Za-z0-9_.-]+$/.test(fileName ?? "")) await rm(await authorizedStoredFile("images", projectId, fileName), { force: true });
  }
  return new NextResponse(null, { status: 204 });
  } catch { console.error("Image deletion failed", { category: "IMAGE_ACTION_FAILED" }); return NextResponse.json({ code: "IMAGE_ACTION_FAILED", error: "Could not delete the image." }, { status: 500 }); }
}
