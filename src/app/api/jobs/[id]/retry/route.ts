import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { jobDisplayName } from "@/server/jobs/display-name";
import { POST as submitJob } from "@/app/api/jobs/route";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const job = await db.job.findUnique({ where: { id: (await params).id } });
  if (!job) return NextResponse.json({ code: "JOB_NOT_FOUND", error: "Job not found." }, { status: 404 });
  if (!["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(job.state)) return NextResponse.json({ code: "JOB_RETRY_ACTIVE", error: "Wait for the current job to finish before retrying." }, { status: 409 });
  let config;
  try { config = JSON.parse(job.configurationJson); } catch { return NextResponse.json({ code: "JOB_RETRY_CONFIG_INVALID", error: "Historical configuration cannot be retried. Duplicate its settings manually." }, { status: 422 }); }
    const input = job.type === "TRAINING" ? { projectId: job.projectId, type: "TRAINING", name: `${jobDisplayName(job)} retry`.slice(0, 100), datasetVersionId: config.datasetVersionId,
      sourceModelId: config.sourceModelId, resumeJobId: config.resumeJobId, configuration: config }
      : { projectId: job.projectId, type: "ANALYSIS", modelId: config.modelId, imageIds: config.imageIds, configuration: { confidence: config.confidence, iou: config.iou, device: config.device, identifierConfig: config.identifierConfig } };
    return await submitJob(new Request(request.url, { method: "POST", headers: request.headers, body: JSON.stringify(input) }));
  } catch { console.error("Job retry failed", { category: "JOB_RETRY_FAILED" }); return NextResponse.json({ code: "JOB_RETRY_FAILED", error: "Could not retry this job." }, { status: 500 }); }
}
