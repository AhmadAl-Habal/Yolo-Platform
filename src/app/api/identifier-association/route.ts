import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";

export async function POST(request: Request) {
  try {
    const access = await managementAccess(request, true);
    if (access.error) return access.error;
    const body = await request.json().catch(() => null) as { jobId: string; imageId: string; detectionIndex: number; vehicleIndex: number | null } | null;
    if (!body || !Number.isInteger(body.detectionIndex) || !(body.vehicleIndex === null || Number.isInteger(body.vehicleIndex))) return NextResponse.json({ code: "DETECTION_INVALID", error: "Choose a detection in this result." }, { status: 400 });
    const job = await db.job.findUnique({ where: { id: body.jobId } });
    if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED" || !job.artifactRefsJson) return NextResponse.json({ code: "RESULT_NOT_FOUND", error: "Completed result not found." }, { status: 404 });
    const config = JSON.parse(job.configurationJson);
    const refs = JSON.parse(job.artifactRefsJson);
    const image = refs.predictions?.images?.find((item: { imageId: string }) => item.imageId === body.imageId);
    const observation = image?.identifierObservations?.find((item: { detectionIndex: number }) => item.detectionIndex === body.detectionIndex);
    const vehicle = body.vehicleIndex === null ? null : image?.detections?.[body.vehicleIndex];
    if (!observation || (body.vehicleIndex !== null && (!vehicle || !config.identifierConfig?.vehicleClasses?.includes(vehicle.className)))) return NextResponse.json({ code: "VEHICLE_DETECTION_INVALID", error: "Choose a vehicle detection from this image." }, { status: 400 });
    observation.manualAssociation = { vehicleIndex: body.vehicleIndex, actorId: access.session!.user.id, updatedAt: new Date().toISOString() };
    const changed = await db.job.updateMany({ where: { id: job.id, artifactRefsJson: job.artifactRefsJson }, data: { artifactRefsJson: JSON.stringify(refs) } });
    if (!changed.count) return NextResponse.json({ code: "RESULT_CHANGED", error: "The result changed; reload and try again." }, { status: 409 });
    return NextResponse.json({ manualAssociation: observation.manualAssociation });
  } catch { console.error("Identifier association failed", { category: "ASSOCIATION_SAVE_FAILED" }); return NextResponse.json({ code: "ASSOCIATION_SAVE_FAILED", error: "Could not save the association. Try again." }, { status: 500 }); }
}
