import type { KnowledgeField, Prisma } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { identifierVariants, validateKnowledgeValues, vehicleFields } from "@/lib/knowledge";
import { db } from "@/server/db/client";

export class VehicleConflict extends Error {}

function definition(field: KnowledgeField) {
  const { key, label, type, optionsJson, required, description, defaultJson, constraintsJson,
    displayOrder, visibleInInspector, searchable, uniqueValue } = field;
  return { key, label, type, optionsJson, required, description, defaultJson, constraintsJson,
    displayOrder, visibleInInspector, searchable, uniqueValue };
}

async function ensureFields(tx: Prisma.TransactionClient, projectId: string, source?: KnowledgeField[]) {
  const project = await tx.project.findFirst({ where: { id: projectId, status: "ACTIVE" } });
  if (!project) throw new VehicleConflict("Inactive destination");
  const existing = await tx.knowledgeField.findMany({ where: { projectId } });
  const occupied = await tx.knowledgeEntry.count({ where: { projectId } });
  const start = existing.reduce((n, f) => Math.max(n, f.displayOrder + 1), 0);
  const ids: string[] = [];
  let created = 0;
  for (const [i, [key, label, type]] of vehicleFields.entries()) {
    const orig = source?.find(f => f.key === key);
    if (source && (!orig || orig.archivedAt || orig.type !== type)) throw new VehicleConflict("Missing or unexpected source field " + key);
    const spec = orig ? definition(orig) : { key, label, type, required: !occupied, displayOrder: start + i,
      description: key === "owner_name" ? "Fictional vehicle owner name" : null,
      constraintsJson: "{}", visibleInInspector: true, searchable: true, uniqueValue: false };
    const current = existing.find(f => f.key === key);
    if (current) {
      if (current.archivedAt || current.type !== type || (orig && !isDeepStrictEqual(definition(current), spec)))
        throw new VehicleConflict("Incompatible destination field " + key);
      ids.push(current.id);
    } else {
      if (occupied && spec.required) throw new VehicleConflict("Adding required fields would invalidate existing records");
      ids.push((await tx.knowledgeField.create({ data: { ...spec, projectId } })).id);
      created++;
    }
  }
  return { created, ids };
}

/** Never copy records when installing the optional field template. */
export function applyVehicleTemplate(projectId: string) {
  return db.$transaction(tx => ensureFields(tx, projectId));
}

/** Local maintenance only. No HTTP endpoint accepts a source project. */
export function copyFictionalVehicle(sourceId: string, projectId: string) {
  return db.$transaction(async tx => {
    if (sourceId === projectId) throw new VehicleConflict("Select separate projects");
    const source = await tx.knowledgeField.findMany({ where: { projectId: sourceId } });
    const record = await tx.knowledgeEntry.findFirst({ where: {
      projectId: sourceId, name: "Demo Vehicle 01", identifier: "BBX3499", archivedAt: null,
    } });
    if (!record || record.identifierKey !== "bbx3499") throw new VehicleConflict("Missing demonstration record");
    const values = JSON.parse(record.valuesJson);
    if (Object.keys(values).length !== vehicleFields.length || !vehicleFields.every(([key]) => Object.hasOwn(values, key)))
      throw new VehicleConflict("Unexpected source values");
    const fields = await ensureFields(tx, projectId, source);
    const schema = await tx.knowledgeField.findMany({ where: { projectId, archivedAt: null } });
    if (Object.keys(validateKnowledgeValues(schema, values).errors).length) throw new VehicleConflict("Destination validation failed");
    const matches = await tx.knowledgeEntry.findMany({ where: { projectId, OR: [
      { identifierKey: { in: identifierVariants(record.identifier!) } }, { name: record.name },
    ] } });
    const { name, description, identifier, identifierKey, valuesJson } = record;
    const old = matches[0];
    if (matches.length > 1 || (old && (old.archivedAt || old.name !== name || old.description !== description ||
        old.identifier !== identifier || old.identifierKey !== identifierKey || !isDeepStrictEqual(JSON.parse(old.valuesJson), values))))
      throw new VehicleConflict("Conflicting destination record");
    if (!old && schema.some(f => f.uniqueValue) && await tx.knowledgeEntry.count({ where: { projectId } }))
      throw new VehicleConflict("Review unique values before copying");
    const dest = old ?? await tx.knowledgeEntry.create({ data: { projectId, name, description, identifier, identifierKey, valuesJson } });
    return { ...fields, recordId: dest.id, recordCreated: !old };
  });
}
