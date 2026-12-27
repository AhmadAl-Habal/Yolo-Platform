import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
const schema = z.object({ name: z.string().trim().min(1).max(100).optional(), description: z.string().trim().max(1000).nullable().optional(), archived: z.boolean().optional() }).strict();
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await params).id; if (!await db.imageSource.findUnique({ where: { id } })) return NextResponse.json({ code: "SOURCE_NOT_FOUND", error: "Source not found." }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ code: "SOURCE_FIELDS_INVALID", error: "Review source name and description." }, { status: 400 });
  const { archived, ...fields } = parsed.data; return NextResponse.json(await db.imageSource.update({ where: { id }, data: { ...fields, status: archived === undefined ? undefined : archived ? "ARCHIVED" : "ACTIVE" } }));
  } catch { console.error("Image source update failed", { category: "IMAGE_ACTION_FAILED" }); return NextResponse.json({ code: "IMAGE_ACTION_FAILED", error: "Could not update the source." }, { status: 500 }); }
}
