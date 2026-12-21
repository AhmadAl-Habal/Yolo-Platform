import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { headers } from "next/headers";
import { createProject } from "@/server/projects/service";
import { db } from "@/server/db/client";
export async function GET() { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); return NextResponse.json(await db.project.findMany({ orderBy: { updatedAt: "desc" } })); }
export async function POST(request: Request) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); try { return NextResponse.json(await createProject(await request.json(), session.user.id), { status: 201 }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid project." }, { status: 400 }); } }
