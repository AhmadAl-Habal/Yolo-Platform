import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { aiEngine, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { managementAccess } from "@/server/management/access";
import { splitDirectories } from "@/server/datasets/explorer";

type Context = { params: Promise<{ id: string }> };
const metadata = z.object({ description: z.string().trim().max(1000).nullable().optional(), license: z.string().trim().max(200).nullable().optional(), sourceUrl: z.url().max(1000).nullable().optional(), revalidate: z.boolean().optional() }).strict();
export async function GET(request: Request, context: Context) {
  const access = await managementAccess(request); if (access.error) return access.error;
  const version = await db.datasetVersion.findUnique({ where: { id: (await context.params).id }, include: { dataset: { include: { project: true } }, models: { select: { id: true, name: true } } } });
  if (!version) return NextResponse.json({ code: "DATASET_MISSING", error: "Dataset version not found." }, { status: 404 });
  const jobs = await db.job.findMany({ where: { projectId: version.dataset.projectId, type: "TRAINING", configurationJson: { contains: version.id } }, select: { id: true, name: true, state: true } });
  return NextResponse.json({ ...version, jobs });
}
export async function PATCH(request: Request, context: Context) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await context.params).id;
  const parsed = metadata.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "DATASET_METADATA_INVALID", error: "Review the dataset metadata." }, { status: 400 });
  const version = await db.datasetVersion.findUnique({ where: { id } });
  if (!version) return NextResponse.json({ code: "DATASET_MISSING", error: "Dataset version not found." }, { status: 404 });
  let status: string | undefined;
  let validationJson: string | undefined;
  if (parsed.data.revalidate) {
    try {
      await splitDirectories(version);
      await aiEngine.validateDataset(version.storageKey);
      status = "READY";
      let prior: Array<{ level: string }> = [];
      try { prior = JSON.parse(version.validationJson); } catch { /* older validation report */ }
      validationJson = JSON.stringify(prior.filter((issue) => issue.level === "warning"));
    } catch (error) {
      if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) });
      const filesystemCode = error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^E[A-Z0-9_]{1,30}$/.test(error.code) ? error.code : undefined;
      console.error("Dataset split revalidation failed", { category: "DATASET_SPLIT_INVALID", ...(filesystemCode ? { filesystemCode } : {}) });
      status = "INVALID";
      validationJson = JSON.stringify([{ level: "error", code: "REVALIDATION_FAILED", message: "Dataset split configuration could not be verified. Review the dataset and server logs." }]);
    }
  }
  const { revalidate: _revalidate, ...fields } = parsed.data; void _revalidate;
  const updated = await db.datasetVersion.update({ where: { id }, data: { ...fields, status, validationJson } });
  return NextResponse.json(updated);
}
export async function DELETE(request: Request, context: Context) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const id = (await context.params).id;
  const version = await db.datasetVersion.findUnique({ where: { id }, include: { dataset: true } });
  if (!version) return NextResponse.json({ code: "DATASET_MISSING", error: "Dataset version not found." }, { status: 404 });
  const [models, jobs] = await Promise.all([db.modelRecord.count({ where: { datasetVersionId: id } }), db.job.count({ where: { projectId: version.dataset.projectId, configurationJson: { contains: id } } })]);
  return NextResponse.json({ error: models || jobs ? `This version is referenced by ${models} models and ${jobs} jobs. Archive the dataset instead.` : "Version deletion is disabled to preserve imported annotations and provenance. Archive the dataset instead." }, { status: 409 });
}
