import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { aiEngine, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";

export async function POST(request: Request) {
  try {
    const access = await managementAccess(request, true); if (access.error) return access.error;
    const body = await request.json().catch(() => null) as { jobId: string; imageId: string; detectionIndex: number } | null;
    if (!body || !Number.isInteger(body.detectionIndex) || body.detectionIndex < 0) return NextResponse.json({ code: "DETECTION_INVALID", error: "Choose a detection in this result." }, { status: 400 });
    const job = await db.job.findUnique({ where: { id: body.jobId } });
    if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED" || !job.artifactRefsJson) return NextResponse.json({ code: "RESULT_NOT_FOUND", error: "Completed result not found." }, { status: 404 });
    const refs = JSON.parse(job.artifactRefsJson);
    const image = refs.predictions?.images?.find((item: { imageId: string }) => item.imageId === body.imageId);
    const detection = image?.detections?.[body.detectionIndex];
    const observation = image?.identifierObservations?.find((item: { detectionIndex: number }) => item.detectionIndex === body.detectionIndex);
    const source = await db.libraryImage.findFirst({ where: { id: body.imageId, projectId: job.projectId } });
    if (!observation || !detection || !source || !Array.isArray(detection.boxPixelsXYXY)) return NextResponse.json({ code: "PLATE_CROP_UNAVAILABLE", error: "The plate crop or source image is unavailable." }, { status: 400 });
    const result = await aiEngine.retryOcr(source.storageKey, detection.boxPixelsXYXY);
    const changed = await db.job.updateMany({ where: { id: job.id, artifactRefsJson: job.artifactRefsJson }, data: { artifactRefsJson: JSON.stringify({ ...refs, predictions: { ...refs.predictions, images: refs.predictions.images.map((item: typeof image) => item.imageId !== body.imageId ? item : { ...item, identifierObservations: item.identifierObservations.map((entry: typeof observation) => entry.detectionIndex !== body.detectionIndex ? entry : { ...entry, lastOcrRetry: { ...result, updatedAt: new Date().toISOString() } }) }) } }) } });
    if (!changed.count) return NextResponse.json({ code: "RESULT_CHANGED", error: "Result changed; reload and retry." }, { status: 409 });
    return NextResponse.json({ result });
  } catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); console.error("OCR retry failed", { category: "OCR_RETRY_FAILED" }); return NextResponse.json({ code: "OCR_RETRY_FAILED", error: "Could not retry OCR. Try again." }, { status: 500 }); }
}
