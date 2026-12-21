import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { headers } from "next/headers";
import { db } from "@/server/db/client";
import { importYoloDataset } from "@/server/datasets/service";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const projectId = (await params).id; if (!await db.project.findUnique({ where: { id: projectId } })) return NextResponse.json({ error: "Project not found." }, { status: 404 }); const form = await request.formData(); const archive = form.get("archive"); const name = form.get("name"); if (!(archive instanceof File) || typeof name !== "string") return NextResponse.json({ error: "name and archive are required." }, { status: 400 }); try { return NextResponse.json(await importYoloDataset(projectId, name, archive, session.user.id), { status: 201 }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed." }, { status: 400 }); } }
