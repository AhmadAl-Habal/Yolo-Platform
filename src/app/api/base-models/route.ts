import { safeBaseModel } from "@/server/ai/safe-base-model";
import { NextResponse } from "next/server";
import { aiEngine, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { managementAccess } from "@/server/management/access";

export async function GET(request: Request) {
  const access = await managementAccess(request);
  if (access.error) return access.error;
  try { const catalog = await aiEngine.baseModels(); return NextResponse.json({ ...catalog, models: catalog.models.map(safeBaseModel) }); }
  catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); return NextResponse.json({ code: "ENGINE_UPSTREAM_FAILURE", error: "The AI engine reported a failure. Check the engine logs." }, { status: 502 }); }
}
