import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { aiEngine } from "@/server/ai/client";
export async function GET() { if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const health = await aiEngine.health(); let hardware = null; if (health.status === "ready") { try { hardware = await aiEngine.hardware(); } catch { /* keep health available */ } } return NextResponse.json({ health, hardware }); }
