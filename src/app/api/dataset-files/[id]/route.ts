import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const version = await db.datasetVersion.findUnique({ where: { id: (await params).id } }); if (!version) return NextResponse.json({ error: "Not found" }, { status: 404 }); const relative = new URL(request.url).searchParams.get("path") ?? ""; const previews = JSON.parse(version.statisticsJson).previews as Array<{ image: string }>; if (!previews.some((preview) => preview.image === relative)) return NextResponse.json({ error: "File is not an approved dataset preview." }, { status: 403 }); const root = storagePath("datasets", version.storageKey); const target = path.resolve(root, relative); if (!target.startsWith(`${root}${path.sep}`)) return NextResponse.json({ error: "Unsafe path" }, { status: 400 }); try { const data = await readFile(target); return new NextResponse(data, { headers: { "content-type": relative.endsWith(".png") ? "image/png" : "image/jpeg", "cache-control": "private, max-age=300" } }); } catch { return NextResponse.json({ error: "File unavailable" }, { status: 404 }); } }
