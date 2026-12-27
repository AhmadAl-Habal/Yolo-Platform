import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { recordActivity } from "@/server/activity";
import { managementAccess } from "@/server/management/access";

const editSchema = z.object({ name: z.string().trim().min(1).max(100).optional(), description: z.string().trim().max(1000).nullable().optional(), tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(), archived: z.boolean().optional() }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const { id } = await params;
  const model = await db.modelRecord.findUnique({ where: { id } });
  if (!model) return NextResponse.json({ code: "MODEL_NOT_FOUND", error: "Model not found" }, { status: 404 });
  try {
    const { name, description, tags, archived } = editSchema.parse(await request.json());
    const updated = await db.modelRecord.update({ where: { id }, data: { name, description, tagsJson: tags === undefined ? undefined : JSON.stringify([...new Set(tags)]), archivedAt: archived === undefined ? undefined : archived ? new Date() : null } });
    await recordActivity("model.updated", updated.name, updated.projectId, access.session!.user.id);
    return NextResponse.json({ id: updated.id, name: updated.name, description: updated.description, tagsJson: updated.tagsJson, archivedAt: updated.archivedAt });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ code: "MODEL_DUPLICATE", error: "This project already has a model with that name and version." }, { status: 409 });
    if (error instanceof z.ZodError) return NextResponse.json({ code: "MODEL_INPUT_INVALID", error: "Review the model name, description and tags." }, { status: 400 });
    return NextResponse.json({ error: "Could not rename the model." }, { status: 500 });
  }
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await params).id;
  const model = await db.modelRecord.findUnique({ where: { id } });
  if (!model) return NextResponse.json({ code: "MODEL_NOT_FOUND", error: "Model not found." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  if (body.confirmName !== model.name) return NextResponse.json({ code: "MODEL_CONFIRM_REQUIRED", error: "Enter the exact model name to confirm deletion." }, { status: 400 });
  const references = await db.job.count({ where: { projectId: model.projectId, OR: [{ configurationJson: { contains: id } }, { artifactRefsJson: { contains: id } }] } });
  if (references) return NextResponse.json({ code: "MODEL_REFERENCED", error: `Model is referenced by ${references} historical jobs. Archive it instead.`, references }, { status: 409 });
  await db.modelRecord.delete({ where: { id } });
  await recordActivity("model.deleted", model.name, model.projectId, access.session!.user.id);
  return new NextResponse(null, { status: 204 });
}
