import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";

const metadata = z.object({ name: z.string().trim().min(2).max(100).optional(), description: z.string().trim().max(1000).nullable().optional(), license: z.string().trim().max(200).nullable().optional(), sourceUrl: z.url().max(1000).nullable().optional(), archived: z.boolean().optional() }).strict();
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const { id } = await context.params;
  if (!await db.dataset.findUnique({ where: { id } })) return NextResponse.json({ code: "DATASET_MISSING", error: "Dataset not found." }, { status: 404 });
  const parsed = metadata.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "DATASET_METADATA_INVALID", error: "Review the dataset name and metadata." }, { status: 400 });
  const { archived, ...fields } = parsed.data;
  try { return NextResponse.json(await db.dataset.update({ where: { id }, data: { ...fields, archivedAt: archived === undefined ? undefined : archived ? new Date() : null } })); }
  catch { return NextResponse.json({ code: "DATASET_DUPLICATE", error: "This dataset name is already used in the project." }, { status: 409 }); }
}
