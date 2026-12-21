import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { storagePath } from "@/server/storage/service";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const image = await db.libraryImage.findUnique({ where: { id: (await params).id } }); if (!image) return NextResponse.json({ error: "Not found" }, { status: 404 }); try { return new NextResponse(await readFile(path.join(storagePath("images", image.projectId), path.basename(image.storageKey))), { headers: { "content-type": image.mimeType, "cache-control": "private, max-age=300" } }); } catch { return NextResponse.json({ error: "File unavailable" }, { status: 404 }); } }
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) { const session = await auth.api.getSession({ headers: await headers() }); if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const image = await db.libraryImage.findUnique({ where: { id: (await params).id } }); if (!image) return NextResponse.json({ error: "Not found" }, { status: 404 }); await db.libraryImage.delete({ where: { id: image.id } }); const remaining = await db.libraryImage.count({ where: { storageKey: image.storageKey } }); if (!remaining) await rm(path.join(storagePath("images", image.projectId), path.basename(image.storageKey)), { force: true }); return new NextResponse(null, { status: 204 }); }
