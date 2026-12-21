import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { recordActivity } from "@/server/activity";

const renameSchema = z.object({ name: z.string().trim().min(1).max(100) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return NextResponse.json({ error: "Untrusted origin" }, { status: 403 });
  const { id } = await params;
  const model = await db.modelRecord.findUnique({ where: { id } });
  if (!model) return NextResponse.json({ error: "Model not found" }, { status: 404 });
  try {
    const { name } = renameSchema.parse(await request.json());
    const updated = await db.modelRecord.update({ where: { id }, data: { name } });
    await recordActivity("model.renamed", `Renamed model to ${name}`, updated.projectId, session.user.id);
    return NextResponse.json({ id: updated.id, name: updated.name });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "This project already has a model with that name and version." }, { status: 409 });
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Enter a model name of 1–100 characters." }, { status: 400 });
    return NextResponse.json({ error: "Could not rename the model." }, { status: 500 });
  }
}
