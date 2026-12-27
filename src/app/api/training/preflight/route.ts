import { safePreflight } from "@/server/ai/safe-preflight";
import { NextResponse } from "next/server";
import { EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { ZodError } from "zod";
import { managementAccess } from "@/server/management/access";
import { prepareTraining, trainingInputSchema, TrainingPreparationError } from "@/server/training/prepare";

export async function POST(request: Request) {
  const access = await managementAccess(request, true);
  if (access.error) return access.error;
  try {
    const prepared = await prepareTraining(trainingInputSchema.parse(await request.json()));
    return NextResponse.json(safePreflight(prepared.preflight));
  } catch (error) {
    if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) });
    if (!(error instanceof ZodError) && !(error instanceof TrainingPreparationError)) console.error("Training preflight failed", { category: "UNCLASSIFIED" });
    const message = error instanceof ZodError ? "Review the training fields and supported value ranges." : error instanceof TrainingPreparationError ? error.message : "Preflight failed. Check the server logs.";
    return NextResponse.json({ code: error instanceof TrainingPreparationError ? error.code : error instanceof ZodError ? "VALIDATION_ERROR" : undefined, error: message }, { status: 400 });
  }
}
