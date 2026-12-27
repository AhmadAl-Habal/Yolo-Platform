import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { identifierClasses, storedIdentifierConfig, validateIdentifierConfig } from "@/server/identifier-config";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  const access = await managementAccess(request, false); if (access.error) return access.error;
  const model = await db.modelRecord.findUnique({ where: { id: (await context.params).id } });
  if (!model) return NextResponse.json({ error: "Model not found." }, { status: 404 });
  let disabled = false, previous;
  try {
    const notes = JSON.parse(model.notes ?? "{}");
    disabled = notes?.identifierDisabled === true;
    if (disabled) previous = validateIdentifierConfig(notes.previousIdentifierConfig, model.classMappingJson);
  } catch { /* Legacy notes or a superseded class mapping. */ }
  return NextResponse.json({
    classes: identifierClasses(model.classMappingJson), disabled, previous,
    config: storedIdentifierConfig(model.notes, model.classMappingJson) ?? null,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request, context: Context) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const model = await db.modelRecord.findUnique({ where: { id: (await context.params).id } });
  if (!model || model.archivedAt) return NextResponse.json({ error: "Model not found." }, { status: 404 });
  try {
    const body = await request.json();
    const config = validateIdentifierConfig(body.config, model.classMappingJson);
    let notes: Record<string, unknown> = {};
    if (model.notes) {
      const parsed: unknown = JSON.parse(model.notes);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Legacy model notes cannot be updated automatically.");
      notes = parsed as Record<string, unknown>;
    }
    if (config) {
      notes.identifierConfig = config;
      delete notes.identifierDisabled;
      delete notes.previousIdentifierConfig;
    } else {
      const last = storedIdentifierConfig(model.notes, model.classMappingJson);
      if (last) notes.previousIdentifierConfig = last;
      delete notes.identifierConfig;
      notes.identifierDisabled = true;
    }
    const changed = await db.modelRecord.updateMany({ where: { id: model.id, notes: model.notes }, data: { notes: JSON.stringify(notes) } });
    if (!changed.count) return NextResponse.json({ error: "Model changed; reload and retry." }, { status: 409 });
    return NextResponse.json({ config: config ?? null });
  } catch { return NextResponse.json({ error: "Check class names and model notes. Existing notes were not changed." }, { status: 400 }); }
}
