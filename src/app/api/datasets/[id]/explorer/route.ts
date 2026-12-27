import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { classColorsByName } from "@/lib/class-colors";
import { listDatasetImages } from "@/server/datasets/explorer";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const version = await db.datasetVersion.findUnique({ where: { id: (await params).id }, include: { dataset: true } });
  if (!version) return NextResponse.json({ code: "DATASET_MISSING", error: "Dataset version not found." }, { status: 404 });
  const query = new URL(request.url).searchParams;
  const split = query.get("split") ?? "train";
  const page = Number(query.get("page") ?? 1);
  if (!["train", "val", "test"].includes(split) || !Number.isInteger(page) || page < 1 || page > 100000) return NextResponse.json({ code: "DATASET_QUERY_INVALID", error: "Choose a valid split and page." }, { status: 400 });
  const classes = await db.objectClass.findMany({ where: { projectId: version.dataset.projectId } });
  try { return NextResponse.json(await listDatasetImages(version, split as "train" | "val" | "test", page, 24, query.get("class") ?? undefined, classColorsByName(classes))); }
  catch { console.error("Dataset browsing failed", { category: "DATASET_BROWSE_FAILED" }); return NextResponse.json({ code: "DATASET_BROWSE_FAILED", error: "Could not browse this dataset. Check local dataset files and server logs." }, { status: 422 }); }
}
