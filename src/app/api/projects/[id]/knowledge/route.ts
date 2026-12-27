import { applyVehicleTemplate, VehicleConflict } from "@/server/knowledge/vehicle-template";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db/client";
import { managementAccess } from "@/server/management/access";
import { csvRows, identifierKey, knowledgeTypes, parseCsv, parseValues, validateKnowledgeValues } from "@/lib/knowledge";

type Ctx = { params: Promise<{ id: string }> };
type Payload = Record<string, unknown>;
class InputError extends Error { constructor(message: string, public fields: Record<string, string> = {}, public fieldCodes: Record<string, string> = {}, public code?: string) { super(message); } }
const str = (value: unknown, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
async function project(id: string) { return db.project.findUnique({ where: { id }, select: { id: true, name: true } }); }
async function schema(id: string) { return db.knowledgeField.findMany({ where: { projectId: id, archivedAt: null }, orderBy: [{ displayOrder: "asc" }, { label: "asc" }] }); }
function filters(url: URL) { const search = str(url.searchParams.get("search"), 100), state = url.searchParams.get("state") ?? "active"; return { search, state, where: { ...(state === "active" ? { archivedAt: null } : state === "archived" ? { archivedAt: { not: null } } : {}) } }; }
function matchesSearch(record: { name: string; identifier: string | null; description: string | null; valuesJson: string }, search: string, fields: Awaited<ReturnType<typeof schema>>) { if (!search) return true; const term = search.toLocaleLowerCase(); return [record.name, record.identifier, record.description, ...fields.filter((field) => field.searchable).map((field) => parseValues(record.valuesJson)[field.key])].some((value) => String(value ?? "").toLocaleLowerCase().includes(term)); }
export async function GET(request: Request, ctx: Ctx) {
  try {
  const access = await managementAccess(request); if (access.error) return access.error;
  const id = (await ctx.params).id; if (!await project(id)) return NextResponse.json({ code: "PROJECT_NOT_FOUND", error: "Project not found." }, { status: 404 });
  const url = new URL(request.url), { search, state, where } = filters(url);
  if (url.searchParams.get("choices") === "active") {
    const recordChoices = await db.knowledgeEntry.findMany({ where: { projectId: id, archivedAt: null },
      select: { id: true, name: true, identifier: true }, orderBy: { name: "asc" } });
    return NextResponse.json({ recordChoices }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const fields = await schema(id);
  if (url.searchParams.get("record")) { const record = await db.knowledgeEntry.findFirst({ where: { id: url.searchParams.get("record")!, projectId: id } }); return record ? NextResponse.json({ ...record, values: parseValues(record.valuesJson) }) : NextResponse.json({ code: "RECORD_NOT_FOUND", error: "Record not found in this project." }, { status: 404 }); }
  if (url.searchParams.get("format") === "template") return new Response(csvRows([["name", "description", "identifier", ...fields.map((field) => field.key)]]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="knowledge-template.csv"' } });
  if (url.searchParams.get("format") === "csv") {
    const records = (await db.knowledgeEntry.findMany({ where: { projectId: id, ...where }, orderBy: { name: "asc" } })).filter((record) => matchesSearch(record, search, fields));
    const rows = [["name", "description", "identifier", "state", ...fields.map((field) => field.key)], ...records.map((record) => { const values = parseValues(record.valuesJson); return [record.name, record.description, record.identifier, record.archivedAt ? "archived" : "active", ...fields.map((field) => values[field.key] ?? null)]; })];
    return new Response(csvRows(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="knowledge-records.csv"' } });
  }
  const page = Math.max(1, Math.min(100000, Number(url.searchParams.get("page")) || 1));
  const sort = url.searchParams.get("sort") === "updated" ? "updatedAt" : url.searchParams.get("sort") === "created" ? "createdAt" : "name";
  const [allRecords, classes, associations, recordChoices] = await Promise.all([
    db.knowledgeEntry.findMany({ where: { projectId: id, ...where }, orderBy: { [sort]: sort === "name" ? "asc" : "desc" } }),
    db.objectClass.findMany({ where: { projectId: id }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true, color: true, active: true } }),
    db.classKnowledgeAssociation.findMany({ where: { projectId: id }, select: { classId: true, recordId: true } }),
    db.knowledgeEntry.findMany({ where: { projectId: id, archivedAt: null }, select: { id: true, name: true, identifier: true }, orderBy: { name: "asc" } }),
  ]);
  const filtered = allRecords.filter((record) => matchesSearch(record, search, fields));
  return NextResponse.json({ fields, records: filtered.slice((page - 1) * 20, page * 20).map((record) => ({ ...record, values: parseValues(record.valuesJson) })), total: filtered.length, page, pageSize: 20, classes, associations, recordChoices, filters: { search, state } });
  } catch { console.error("Knowledge load failed", { category: "KNOWLEDGE_LOAD_FAILED" }); return NextResponse.json({ code: "KNOWLEDGE_LOAD_FAILED", error: "Could not load the Knowledge Base. Try again." }, { status: 500 }); }
}

async function checkedRecord(id: string, projectId: string) { const record = await db.knowledgeEntry.findFirst({ where: { id, projectId } }); if (!record) throw new InputError("Knowledge record not found in this project.", {}, {}, "RECORD_NOT_FOUND"); return record; }
async function recordData(projectId: string, body: Payload, excludeId?: string) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() || null : null;
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() || null : null;
  if (!name) throw new InputError("Enter a record name.", { name: "Enter a record name." }, { name: "REQUIRED" });
  if (name.length > 160) throw new InputError("Record name is too long.", { name: "Use at most 160 characters." }, { name: "LENGTH" });
  if (description && description.length > 2000) throw new InputError("Description is too long.", { description: "Use at most 2,000 characters." }, { description: "LENGTH" });
  if (identifier && identifier.length > 160) throw new InputError("Identifier is too long.", { identifier: "Use at most 160 characters." }, { identifier: "LENGTH" });
  const fields = await schema(projectId); const input = body.values && typeof body.values === "object" && !Array.isArray(body.values) ? body.values as Record<string, unknown> : {};
  const result = validateKnowledgeValues(fields, input);
  if (Object.keys(result.errors).length) throw new InputError("Correct the highlighted fields.", result.errors, result.errorCodes);
  const existing = await db.knowledgeEntry.findMany({ where: { projectId, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { identifierKey: true, valuesJson: true } });
  if (identifier && existing.some((row) => row.identifierKey === identifierKey(identifier))) throw new InputError("This identifier is already in use.", { identifier: "Use a unique identifier in this project." }, { identifier: "DUPLICATE" });
  for (const field of fields.filter((item) => item.uniqueValue)) { const value = result.values[field.key]; if (value !== null && existing.some((row) => parseValues(row.valuesJson)[field.key] === value)) throw new InputError(`${field.label} must be unique.`, { [field.key]: `${field.label} is already used by another record.` }, { [field.key]: "DUPLICATE" }); }
  const previous = excludeId ? await db.knowledgeEntry.findUnique({ where: { id: excludeId }, select: { valuesJson: true } }) : null;
  return { name, description, identifier, identifierKey: identifier ? identifierKey(identifier) : null, valuesJson: JSON.stringify({ ...(previous ? parseValues(previous.valuesJson) : {}), ...result.values }) };
}
export async function POST(request: Request, ctx: Ctx) {
  try {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const projectId = (await ctx.params).id; if (!await project(projectId)) return NextResponse.json({ code: "PROJECT_NOT_FOUND", error: "Project not found." }, { status: 404 });
    const body = await request.json().catch(() => { throw new InputError("The request is invalid.", {}, {}, "INVALID_REQUEST"); }) as Payload;
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new InputError("The request is invalid.", {}, {}, "INVALID_REQUEST");
    const action = str(body.action, 40);
    if (action === "vehicle.template") return NextResponse.json(await applyVehicleTemplate(projectId));
    if (action === "field.reorder") { const fields = await schema(projectId); const index = fields.findIndex((item) => item.id === str(body.id)); const next = index + Number(body.direction); if (index < 0 || ![-1, 1].includes(Number(body.direction)) || next < 0 || next >= fields.length) throw new InputError("This field cannot move further.", {}, {}, "FIELD_MOVE_BLOCKED"); [fields[index], fields[next]] = [fields[next], fields[index]]; await db.$transaction(fields.map((field, position) => db.knowledgeField.update({ where: { id: field.id }, data: { displayOrder: position } }))); return NextResponse.json({ reordered: true }); }
    if (action === "field.create" || action === "field.update") {
      const key = typeof body.key === "string" ? body.key.trim().toLowerCase() : ""; const label = typeof body.label === "string" ? body.label.trim() : ""; const type = str(body.type, 30);
      if (key.length > 80) throw new InputError("Field key is too long.", { key: "Use at most 80 characters." }, { key: "MAX_80" });
      if (label.length > 160) throw new InputError("Field name is too long.", { label: "Use at most 160 characters." }, { label: "MAX_160" });
      if (!/^[a-z][a-z0-9_]*$/.test(key) || ["name", "description", "identifier", "state"].includes(key)) throw new InputError("Use a key starting with a letter and containing only lowercase letters, numbers and underscores.", { key: "Use lowercase letters, numbers and underscores; start with a letter." }, { key: "KEY_FORMAT" });
      if (!label) throw new InputError("Enter a field label.", { label: "Enter a field label." }, { label: "REQUIRED" });
      if (!knowledgeTypes.includes(type as typeof knowledgeTypes[number]) && type !== "NUMBER") throw new InputError("Choose a supported field type.", { type: "Choose a supported field type." }, { type: "TYPE_UNSUPPORTED" });
      const options = Array.isArray(body.options) ? body.options.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean).slice(0, 100) : [];
      if (type === "SELECT" && !options.length) throw new InputError("Add at least one select option.", { options: "Add at least one option." }, { options: "OPTIONS_REQUIRED" });
      const constraints = body.constraints && typeof body.constraints === "object" && !Array.isArray(body.constraints) ? body.constraints as Record<string, unknown> : {};
      for (const [name, value] of Object.entries(constraints)) if (!["min", "max", "minLength", "maxLength"].includes(name) || typeof value !== "number" || !Number.isFinite(value)) throw new InputError("Enter valid numeric field constraints.", { constraints: "Use numeric minimum and maximum values." }, { constraints: "CONSTRAINTS_INVALID" });
      if (["minLength", "maxLength"].some((name) => constraints[name] !== undefined && (!Number.isInteger(constraints[name]) || Number(constraints[name]) < 0)) || constraints.min !== undefined && constraints.max !== undefined && Number(constraints.min) > Number(constraints.max) || constraints.minLength !== undefined && constraints.maxLength !== undefined && Number(constraints.minLength) > Number(constraints.maxLength)) throw new InputError("The minimum constraint cannot exceed the maximum.", { constraints: "Check minimum and maximum values." }, { constraints: "CONSTRAINT_ORDER" });
      const defaultValue = str(body.defaultValue, 500);
      if (defaultValue) { const test = validateKnowledgeValues([{ key, label, type, required: true, optionsJson: JSON.stringify(options), constraintsJson: JSON.stringify(constraints) }], { [key]: defaultValue }); if (Object.keys(test.errors).length) throw new InputError("The default value is invalid for this field.", { defaultValue: Object.values(test.errors)[0] }, { defaultValue: test.errorCodes[key] }); }
      const input = { projectId, key, label, type, required: body.required === true, description: str(body.description, 500) || null, optionsJson: type === "SELECT" ? JSON.stringify(options) : null, defaultJson: defaultValue ? JSON.stringify(defaultValue) : null, constraintsJson: JSON.stringify(constraints), displayOrder: Number.isInteger(body.displayOrder) ? Number(body.displayOrder) : 0, visibleInInspector: body.visibleInInspector !== false, searchable: body.searchable !== false, uniqueValue: body.uniqueValue === true };
      if (action === "field.create") { if (input.required && !defaultValue && await db.knowledgeEntry.count({ where: { projectId } })) throw new InputError("Existing records need a default value before a new required field can be added.", { defaultValue: "Provide a default for existing records or leave this field optional." }, { defaultValue: "DEFAULT_REQUIRED" }); return NextResponse.json(await db.knowledgeField.create({ data: input }), { status: 201 }); }
      const old = await db.knowledgeField.findFirst({ where: { id: str(body.id), projectId } }); if (!old) throw new InputError("Field not found in this project.", {}, {}, "FIELD_NOT_FOUND");
      const count = await db.knowledgeEntry.count({ where: { projectId } });
      if (count && (key !== old.key || type !== old.type || input.required && !old.required)) throw new InputError("This field has records. Its key, type and required setting cannot be changed until those records are updated.", {}, {}, "FIELD_IN_USE");
      if (count) {
        const records = await db.knowledgeEntry.findMany({ where: { projectId }, select: { valuesJson: true } });
        const candidate = { key, label, type, required: input.required, optionsJson: input.optionsJson, constraintsJson: input.constraintsJson };
        if (records.some((record) => Object.keys(validateKnowledgeValues([candidate], parseValues(record.valuesJson)).errors).length)) throw new InputError("Existing records do not satisfy these field options or constraints. Update those records before changing this field.", {}, {}, "FIELD_CONSTRAINTS_CONFLICT");
      }
      if (count && input.uniqueValue && !old.uniqueValue) { const values = (await db.knowledgeEntry.findMany({ where: { projectId }, select: { valuesJson: true } })).map((row) => parseValues(row.valuesJson)[key]).filter((value) => value !== null && value !== undefined); if (new Set(values).size !== values.length) throw new InputError("Existing records contain duplicate values for this field. Resolve them before enabling uniqueness.", {}, {}, "FIELD_DUPLICATES"); }
      return NextResponse.json(await db.knowledgeField.update({ where: { id: old.id }, data: input }));
    }
    if (action === "field.archive") { const old = await db.knowledgeField.findFirst({ where: { id: str(body.id), projectId } }); if (!old) throw new InputError("Field not found.", {}, {}, "FIELD_NOT_FOUND"); return NextResponse.json(await db.knowledgeField.update({ where: { id: old.id }, data: { archivedAt: new Date() } })); }
    if (action === "record.create" || action === "record.update" || action === "record.duplicate") {
      const old = action !== "record.create" ? await checkedRecord(str(body.id), projectId) : null;
      const source = action === "record.duplicate" && old ? { ...body, name: `${old.name} copy`, description: old.description, identifier: null, values: parseValues(old.valuesJson) } : body;
      const data = await recordData(projectId, source, action === "record.update" ? old?.id : undefined);
      return NextResponse.json(action === "record.update" && old ? await db.knowledgeEntry.update({ where: { id: old.id }, data }) : await db.knowledgeEntry.create({ data: { projectId, ...data } }), { status: action === "record.update" ? 200 : 201 });
    }
    if (["record.archive", "record.restore", "record.delete"].includes(action)) {
      const old = await checkedRecord(str(body.id), projectId);
      if (action === "record.delete") { const [associations, links] = await Promise.all([db.classKnowledgeAssociation.count({ where: { recordId: old.id } }), db.knowledgeDetectionLink.count({ where: { recordId: old.id } })]); if (associations || links) throw new InputError("This record is linked to classes or saved results. Archive it instead.", {}, {}, "RECORD_LINKED"); await db.knowledgeEntry.delete({ where: { id: old.id } }); return NextResponse.json({ deleted: true }); }
      return NextResponse.json(await db.knowledgeEntry.update({ where: { id: old.id }, data: { archivedAt: action === "record.archive" ? new Date() : null } }));
    }
    if (action === "association.set") {
      const classId = str(body.classId), recordId = str(body.recordId);
      const cls = await db.objectClass.findFirst({ where: { id: classId, projectId } }); if (!cls) throw new InputError("Choose a class in this project.", { classId: "Choose a valid class." }, { classId: "CLASS_INVALID" }, "CLASS_INVALID");
      if (!recordId) { await db.classKnowledgeAssociation.deleteMany({ where: { projectId, classId } }); return NextResponse.json({ unlinked: true }); }
      const record = await checkedRecord(recordId, projectId); if (record.archivedAt) throw new InputError("Restore the record before associating it with a class.", {}, {}, "RECORD_ARCHIVED");
      return NextResponse.json(await db.classKnowledgeAssociation.upsert({ where: { classId }, update: { recordId }, create: { projectId, classId, recordId } }));
    }
    if (action === "csv.preview" || action === "csv.import") {
      if (typeof body.csv !== "string" || body.csv.length > 2_000_000) throw new InputError("Choose a CSV file under 2 MB.", {}, {}, "CSV_SIZE");
      const text = body.csv; let rows: string[][]; try { rows = parseCsv(text); } catch { throw new InputError("The CSV has an invalid quoted value. Check commas, double quotes and line endings.", {}, {}, "CSV_QUOTING"); } if (!rows.length || rows.length > 1001) throw new InputError("CSV must contain a header and at most 1,000 data rows.", {}, {}, "CSV_ROWS");
      const headers = rows[0];
      if (headers.some((header) => !header.trim()) || new Set(headers).size !== headers.length || rows.some((row) => row.length !== headers.length)) {
        throw new InputError("Use unique, nonempty column names and the same number of cells in every row.", {}, {}, "CSV_COLUMNS");
      }
      const mapping = body.mapping && typeof body.mapping === "object" && !Array.isArray(body.mapping) ? body.mapping as Record<string, string> : Object.fromEntries(headers.map((header) => [header, header]));
      const fields = await schema(projectId); const valid = new Set(["name", "description", "identifier", ...fields.map((field) => field.key)]);
      if (Object.values(mapping).some((key) => key && !valid.has(key)) || new Set(Object.values(mapping).filter(Boolean)).size !== Object.values(mapping).filter(Boolean).length) throw new InputError("Map each column to one valid field.", {}, {}, "CSV_MAPPING");
      const existing = await db.knowledgeEntry.findMany({ where: { projectId }, select: { identifierKey: true, valuesJson: true } });
      const seen = new Set(existing.map((row) => row.identifierKey).filter(Boolean)); const uniqueSeen = new Map(fields.filter((field) => field.uniqueValue).map((field) => [field.key, new Set(existing.map((row) => parseValues(row.valuesJson)[field.key]).filter((value) => value !== null && value !== undefined))])); const preview: Array<{ row: number; name: string; errors: Record<string, string>; errorCodes: Record<string, string> }> = []; const prepared: Array<ReturnType<typeof recordData> extends Promise<infer T> ? T : never> = [];
      for (let index = 1; index < rows.length; index++) {
        const input: Payload = { values: {} }; const cells = rows[index];
        headers.forEach((header, column) => { const key = mapping[header]; if (!key) return; if (["name", "description", "identifier"].includes(key)) input[key] = cells[column] ?? ""; else (input.values as Record<string, unknown>)[key] = cells[column] ?? ""; });
        const errors: Record<string, string> = {}, errorCodes: Record<string, string> = {}; let data: Awaited<ReturnType<typeof recordData>> | null = null;
        try { data = await recordData(projectId, input); } catch (error) { if (error instanceof InputError) { Object.assign(errors, error.fields); Object.assign(errorCodes, error.fieldCodes); } else throw error; }
        const key = identifierKey(str(input.identifier)); if (key && seen.has(key)) { errors.identifier = "Duplicate identifier in this file or project."; errorCodes.identifier = "DUPLICATE"; }
        if (key) seen.add(key);
        if (data) for (const [field, values] of uniqueSeen) { const value = parseValues(data.valuesJson)[field]; if (value !== null && value !== undefined) { if (values.has(value)) { errors[field] = "Duplicate value in this file or project."; errorCodes[field] = "DUPLICATE"; } values.add(value); } }
        if (data && !Object.keys(errors).length) prepared.push(data);
        preview.push({ row: index + 1, name: str(input.name), errors, errorCodes });
      }
      const invalid = preview.filter((item) => Object.keys(item.errors).length);
      if (action === "csv.preview") return NextResponse.json({ preview, validCount: prepared.length, invalidCount: invalid.length, atomic: true, headers });
      if (invalid.length) return NextResponse.json({ code: "CSV_INVALID_ROWS", error: "Fix every row before importing. No records were added.", preview }, { status: 422 });
      await db.$transaction(prepared.map((data) => db.knowledgeEntry.create({ data: { projectId, ...data } })));
      return NextResponse.json({ created: prepared.length, atomic: true }, { status: 201 });
    }
    throw new InputError("Choose a supported Knowledge Base action.", {}, {}, "ACTION_UNSUPPORTED");
  } catch (error) {
    if (error instanceof VehicleConflict) return NextResponse.json({ code: "VEHICLE_CONFLICT", error: "Incompatible vehicle fields." }, { status: 409 });
    if (error instanceof InputError) return NextResponse.json({ code: error.code ?? "KNOWLEDGE_VALIDATION_FAILED", error: error.message, fields: error.fields, fieldCodes: error.fieldCodes }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ code: "DUPLICATE_KEY", error: "That key or identifier already exists in this project." }, { status: 409 });
    console.error("Knowledge action failed", { category: "KNOWLEDGE_ACTION_FAILED" });
    return NextResponse.json({ code: "KNOWLEDGE_ACTION_FAILED", error: "Could not complete the Knowledge Base action. Try again." }, { status: 500 });
  }
}
