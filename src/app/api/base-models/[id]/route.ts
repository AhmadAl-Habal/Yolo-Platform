import { safeBaseModelAction } from "@/server/ai/safe-base-model";
import { NextResponse } from "next/server";
import { z } from "zod";
import { aiEngine, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";

type Context = { params: Promise<{ id: string }> };
const idSchema = z.enum(["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"]);

export async function POST(request: Request, context: Context) {
  const access = await managementAccess(request, true);
  if (access.error) return access.error;
  const id = idSchema.safeParse((await context.params).id);
  if (!id.success) return NextResponse.json({ code: "BASE_UNSUPPORTED", error: "Unsupported official base model." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  if (body.action !== "install" && body.action !== "cancel") return NextResponse.json({ code: "BASE_ACTION_INVALID", error: "Choose install or cancel." }, { status: 400 });
  try { return NextResponse.json(safeBaseModelAction(body.action === "install" ? await aiEngine.installBaseModel(id.data) : await aiEngine.cancelBaseModel(id.data)),
    { status: body.action === "install" ? 202 : 200 }); }
  catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); return NextResponse.json({ code: "BASE_ACTION_FAILED", error: "Base model action failed." }, { status: 500 }); }
}

export async function DELETE(request: Request, context: Context) {
  const access = await managementAccess(request, true);
  if (access.error) return access.error;
  const id = idSchema.safeParse((await context.params).id);
  if (!id.success) return NextResponse.json({ code: "BASE_UNSUPPORTED", error: "Unsupported official base model." }, { status: 400 });
  const active = await db.job.findMany({ where: { type: "TRAINING", state: { in: ["QUEUED", "RUNNING"] } }, select: { configurationJson: true } });
  if (active.some((job) => { try { const config = JSON.parse(job.configurationJson); return (config.init_mode ?? "pretrained") === "pretrained" && config.architecture === id.data; } catch { return false; } }))
    return NextResponse.json({ code: "BASE_IN_USE", error: "An active training job uses this base model." }, { status: 409 });
  try { return NextResponse.json(safeBaseModelAction(await aiEngine.removeBaseModel(id.data))); }
  catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); return NextResponse.json({ code: "BASE_ACTION_FAILED", error: "Could not remove base weights." }, { status: 500 }); }
}
