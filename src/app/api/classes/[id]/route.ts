import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { resolveClassColors, validClassColor } from "@/lib/class-colors";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = (await params).id;
  const item = await db.objectClass.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Class not found." }, { status: 404 });
  let body: { color?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const color = typeof body.color === "string" ? body.color.trim().toLowerCase() : "";
  if (!validClassColor(color)) return NextResponse.json({ error: "Choose a six-digit hex color." }, { status: 400 });
  const classes = await db.objectClass.findMany({ where: { projectId: item.projectId } });
  const resolved = resolveClassColors(classes);
  if (classes.some((other) => other.id !== id && resolved.get(other.id) === color)) return NextResponse.json({ error: "This color is already used by another class in the project." }, { status: 409 });
  const saved = await db.objectClass.update({ where: { id }, data: { color } });
  return NextResponse.json({ id: saved.id, color: saved.color });
}
