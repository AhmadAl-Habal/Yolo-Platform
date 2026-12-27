import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { authorizedStoredFile } from "@/server/storage/service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request); if (access.error) return access.error;
  const model = await db.modelRecord.findUnique({ where: { id: (await params).id } });
  if (!model?.artifactKey) return NextResponse.json({ error: "Model weights unavailable." }, { status: 404 });
  const [projectId, fileName, extra] = model.artifactKey.split("/");
  if (extra || projectId !== model.projectId || !/^[a-zA-Z0-9_.-]+\.(pt|pth|onnx)$/.test(fileName ?? "")) return NextResponse.json({ error: "Invalid artifact reference." }, { status: 422 });
  try { return new NextResponse(await readFile(await authorizedStoredFile("models", projectId, fileName)), { headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: "Weights file unavailable." }, { status: 404 }); }
}
