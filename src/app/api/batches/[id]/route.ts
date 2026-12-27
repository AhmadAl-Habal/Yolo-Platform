import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
const schema = z.object({ name: z.string().trim().min(1).max(100).optional(), description: z.string().trim().max(1000).nullable().optional(), archived: z.boolean().optional() }).strict();
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await params).id; if (!await db.imageBatch.findUnique({ where: { id } })) return NextResponse.json({ code: "BATCH_NOT_FOUND", error: "Batch not found." }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ code: "BATCH_FIELDS_INVALID", error: "Review batch name and description." }, { status: 400 });
  const { archived, ...fields } = parsed.data; return NextResponse.json(await db.imageBatch.update({ where: { id }, data: { ...fields, archivedAt: archived === undefined ? undefined : archived ? new Date() : null } }));
  } catch { console.error("Image batch update failed", { category: "IMAGE_ACTION_FAILED" }); return NextResponse.json({ code: "IMAGE_ACTION_FAILED", error: "Could not update the batch." }, { status: 500 }); }
}
