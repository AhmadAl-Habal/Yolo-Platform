import { EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { validateCheckpoint, CheckpointValidationError } from "@/server/models/validate-checkpoint";

const input = z.object({ expectedSha256: z.string().regex(/^[a-f0-9]{64}$/), confirmName: z.string() });
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const user = await db.user.findUnique({ where: { id: access.session!.user.id }, select: { role: true } });
  if (user?.role !== "ADMIN") return NextResponse.json({ code: "ADMIN_REQUIRED", error: "Administrator access is required to trust a checkpoint." }, { status: 403 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "CHECKSUM_REQUIRED", error: "Confirm the model name and exact SHA-256 checksum." }, { status: 400 });
  const model = await db.modelRecord.findUnique({ where: { id: (await params).id } });
  if (!model?.artifactKey || model.status !== "REGISTERED" || parsed.data.confirmName !== model.name) return NextResponse.json({ code: "MODEL_CONFIRM_REQUIRED", error: "Select an unverified model and confirm its name." }, { status: 422 });
  try {
    const digest = await validateCheckpoint(model, parsed.data.expectedSha256);
    await db.modelRecord.update({ where: { id: model.id }, data: { status: "VALIDATED" } });
    return NextResponse.json({ status: "VALIDATED", sha256: digest });
  } catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); return NextResponse.json({ code: error instanceof CheckpointValidationError ? error.code : "CHECKPOINT_VALIDATION_FAILED", error: error instanceof CheckpointValidationError ? error.message : "Model validation failed. Check the server logs." }, { status: 422 }); }
}
