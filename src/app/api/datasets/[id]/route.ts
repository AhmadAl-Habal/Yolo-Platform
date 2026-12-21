import { rm } from "node:fs/promises";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
import { recordActivity } from "@/server/activity";
async function access(id: string) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return null; const version = await db.datasetVersion.findUnique({ where: { id }, include: { dataset: { include: { project: true } } } }); return version ? { session, version } : null; }
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) { const result = await access((await params).id); if (!result) return NextResponse.json({ error: "Unauthorized or missing dataset." }, { status: 401 }); return NextResponse.json(result.version); }
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) { const result = await access((await params).id); if (!result) return NextResponse.json({ error: "Unauthorized or missing dataset." }, { status: 401 }); const { version } = result; const models = await db.modelRecord.count({ where: { datasetVersionId: version.id } }); if (models) return NextResponse.json({ error: "Dataset version is referenced by a model and cannot be deleted." }, { status: 409 }); await db.datasetVersion.delete({ where: { id: version.id } }); await rm(storagePath("datasets", version.storageKey), { recursive: true, force: true }); await recordActivity("dataset.deleted", `${version.dataset.name} v${version.version}`, version.dataset.projectId, result.session.user.id); return new NextResponse(null, { status: 204 }); }
