import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { resolveClassColors, validClassColor } from "@/lib/class-colors";

const edit = z.object({ color: z.string().optional(), label: z.string().trim().max(100).nullable().optional(), description: z.string().trim().max(1000).nullable().optional(), active: z.boolean().optional() }).strict();
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await params).id;
  const item = await db.objectClass.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Class not found." }, { status: 404 });
  const parsed = edit.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Review class presentation fields." }, { status: 400 });
  const color = parsed.data.color?.trim().toLowerCase();
  if (color && !validClassColor(color)) return NextResponse.json({ error: "Choose a six-digit hex color." }, { status: 400 });
  if (color) { const classes = await db.objectClass.findMany({ where: { projectId: item.projectId } }); const resolved = resolveClassColors(classes); if (classes.some((other) => other.id !== id && resolved.get(other.id) === color)) return NextResponse.json({ error: "This color is already used by another class in the project." }, { status: 409 }); }
  const saved = await db.objectClass.update({ where: { id }, data: { color, label: parsed.data.label, description: parsed.data.description, active: parsed.data.active } });
  return NextResponse.json({ id: saved.id, color: saved.color, label: saved.label, description: saved.description, active: saved.active });
}
