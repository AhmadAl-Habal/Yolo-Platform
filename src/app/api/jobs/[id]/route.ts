import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { aiEngine } from "@/server/ai/client";
import { syncJob } from "@/server/ai/sync";
import { jobDisplayName } from "@/server/jobs/display-name";

type Context = { params: Promise<{ id: string }> };
async function allowed(id: string) { const user = await auth.api.getSession({ headers: await headers() }); if (!user) return null; return db.job.findUnique({ where: { id } }); }

export async function GET(_: Request, context: Context) { const { id } = await context.params; const job = await allowed(id); if (!job) return NextResponse.json({ error: "Unauthorized or missing job" }, { status: 404 }); const current = await syncJob(id); if (!current) return NextResponse.json({ error: "Job missing" }, { status: 404 }); const { artifactRefsJson: _refs, ...summary } = current; void _refs; return NextResponse.json({ ...summary, displayName: jobDisplayName(current) }); }
export async function POST(_: Request, context: Context) { const { id } = await context.params; const job = await allowed(id); if (!job) return NextResponse.json({ error: "Unauthorized or missing job" }, { status: 404 }); try { const remote = await aiEngine.cancelJob(id); const updated = await db.job.update({ where: { id }, data: { state: remote.state.toUpperCase(), progress: Math.round(remote.progress), finishedAt: new Date() } }); return NextResponse.json({ ...updated, displayName: jobDisplayName(updated) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Engine unavailable" }, { status: 503 }); } }
