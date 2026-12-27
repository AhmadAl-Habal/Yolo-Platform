import { db } from "@/server/db/client";
import { identifierKey, identifierVariants, matchClass, matchIdentifier, parseValues, type KnowledgeMatch, type KnowledgeRecordData } from "@/lib/knowledge";
import { resolveClassColors } from "@/lib/class-colors";

export type DetectionInput = { classIndex: number; className: string };
type OcrReading = { status: string; text: string; confidence: number | null; engine?: string };
type IdentifierObservation = { manualAssociation?: { vehicleIndex: number | null }; lastOcrRetry?: OcrReading; detectionIndex: number; ocr: OcrReading & { verification?: OcrReading }; normalizedIdentifier: string; association: { status: string; vehicleIndex: number | null }; vehicleDetectionIndices?: number[] };
export type PredictionInput = { images: Array<{ imageId?: string; detections: DetectionInput[]; identifierObservations?: IdentifierObservation[] }> };
export type KnowledgeDisplay = { recordIdentifier?: string | null; status: KnowledgeMatch["status"]; method: KnowledgeMatch["method"] | "automatic-ocr"; recordId: string | null; recordName: string | null; description: string | null; values: Record<string, unknown>; linkedAt: string | null; historical: boolean; identifierEntered?: string | null };
export type KnowledgeView = {
  projectName?: string; candidates?: Record<string, KnowledgeDisplay>; fields: Array<{ key: string; label: string; visibleInInspector: boolean }>; links: Record<string, KnowledgeDisplay>; projectId: string; modelName: string | null };

const empty = (status: KnowledgeDisplay["status"] = "not-configured"): KnowledgeDisplay => ({ status, method: null, recordId: null, recordName: null, description: null, values: {}, linkedAt: null, historical: false });
function display(match: KnowledgeMatch): KnowledgeDisplay { const record = match.status === "archived-or-unavailable" ? null : match.record; return { recordIdentifier: record?.identifier ?? null, status: match.status, method: match.method, recordId: record?.id ?? null, recordName: record?.name ?? null, description: record?.description ?? null, values: record ? parseValues(record.valuesJson) : {}, linkedAt: null, historical: false }; }
function snapshot(link: { status: string; method: string | null; recordId: string | null; recordSnapshotJson: string | null; createdAt: Date; identifierEntered: string | null }): KnowledgeDisplay {
  let record: { identifier?: string | null; name?: string; description?: string | null; values?: Record<string, unknown> } = {};
  try { record = JSON.parse(link.recordSnapshotJson ?? "{}"); } catch { /* legacy snapshot */ }
  return { recordIdentifier: record.identifier ?? null, status: link.status as KnowledgeDisplay["status"], method: link.method as KnowledgeDisplay["method"], recordId: link.recordId, recordName: record.name ?? null, description: record.description ?? null, values: record.values ?? {}, linkedAt: link.createdAt.toISOString(), historical: true, identifierEntered: link.identifierEntered };
}
export function eligibleAutomaticIdentifier(observation: IdentifierObservation, detectionCount: number): boolean {
  const { ocr, association, detectionIndex } = observation;
  const second = ocr.verification;
  const vehicle = association.vehicleIndex;
  return ocr.engine === "consensus" && ocr.status === "recognized" && second?.engine === "tesseract" && second.status === "recognized"
    && typeof ocr.confidence === "number" && Number.isFinite(ocr.confidence) && ocr.confidence >= 0.7 && ocr.confidence <= 1
    && typeof second.confidence === "number" && Number.isFinite(second.confidence) && second.confidence >= 0.7 && second.confidence <= 1
    && !!identifierKey(ocr.text) && identifierKey(ocr.text) === identifierKey(second.text)
    && association.status === "associated" && Number.isInteger(vehicle) && vehicle !== null && vehicle >= 0 && vehicle < detectionCount
    && vehicle !== detectionIndex && !!observation.vehicleDetectionIndices?.includes(vehicle);
}
export async function bindModelClasses(projectId: string, modelId: string, persist = false) {
  const model = await db.modelRecord.findFirst({ where: { id: modelId, projectId } });
  if (!model) return { model: null, bindings: new Map<number, string>() };
  let mapping: Array<{ index: number; name: string }> = [];
  try { const raw: unknown = JSON.parse(model.classMappingJson); if (Array.isArray(raw)) mapping = raw.filter((item): item is { index: number; name: string } => typeof item?.index === "number" && typeof item?.name === "string"); } catch { /* invalid mapping */ }
  const classes = await db.objectClass.findMany({ where: { projectId } });
  const existing = await db.modelKnowledgeClassMap.findMany({ where: { projectId, modelId } });
  const byIndex = new Map(existing.map((item) => [item.classIndex, item.classId]));
  for (const item of mapping) { if (byIndex.has(item.index)) continue; const candidates = classes.filter((row) => row.displayName === item.name); if (candidates.length !== 1) continue; const classId = persist ? (await db.modelKnowledgeClassMap.upsert({ where: { modelId_classIndex: { modelId, classIndex: item.index } }, update: {}, create: { projectId, modelId, classIndex: item.index, classId: candidates[0].id } })).classId : candidates[0].id; byIndex.set(item.index, classId); }
  return { model, bindings: byIndex, mapping: new Map(mapping.map((item) => [item.index, item.name])) };
}
export async function modelClassColors(projectId: string, modelId: string) {
  const [bound, classes] = await Promise.all([bindModelClasses(projectId, modelId), db.objectClass.findMany({ where: { projectId } })]);
  const byId = resolveClassColors(classes);
  const colors: Record<string, string> = {};
  for (const [index, classId] of bound.bindings) { const name = bound.mapping?.get(index), color = byId.get(classId); if (name && color) colors[name] = color; }
  return colors;
}
export async function knowledgeForPredictions(projectId: string, modelId: string, predictions: PredictionInput, jobId?: string, persistBindings = false): Promise<KnowledgeView> {
  const [fields, associationRows, savedRows, bound, project] = await Promise.all([
    db.knowledgeField.findMany({ where: { projectId, archivedAt: null }, orderBy: [{ displayOrder: "asc" }, { label: "asc" }] }),
    db.classKnowledgeAssociation.findMany({ where: { projectId }, include: { record: true, objectClass: true } }),
    jobId ? db.knowledgeDetectionLink.findMany({ where: { projectId, jobId } }) : Promise.resolve([]),
    bindModelClasses(projectId, modelId, persistBindings),
    db.project.findUnique({ where: { id: projectId }, select: { name: true } }),
  ]);
  const association = new Map(associationRows.map((row) => [row.classId, row]));
  const saved = new Map(savedRows.map((row) => [`${row.imageId}:${row.detectionIndex}`, row]));
  // Confirmed snapshots are historical. Never fetch a live replacement for one.
  const keys = new Set<string>();
  for (const image of predictions.images) for (const observation of image.identifierObservations ?? []) {
    if (image.imageId && saved.get(`${image.imageId}:${observation.detectionIndex}`)?.recordId) continue;
    const reading = observation.lastOcrRetry ?? observation.ocr;
    if (reading?.status === "recognized" && reading.text?.trim() && reading.text.length <= 160)
      identifierVariants(reading.text).forEach(key => keys.add(key));
  }
  const records = keys.size ? await db.knowledgeEntry.findMany({ where: { projectId, identifierKey: { in: [...keys] } } }) : [];
  const candidates: Record<string, KnowledgeDisplay> = {};
  const links: Record<string, KnowledgeDisplay> = {};
  for (let imageIndex = 0; imageIndex < predictions.images.length; imageIndex++) {
    const image = predictions.images[imageIndex];
    for (let position = 0; position < image.detections.length; position++) {
      const detection = image.detections[position]; const key = `${imageIndex}:${position + 1}`;
      const savedLink = image.imageId ? saved.get(`${image.imageId}:${position}`) : null;
      const observation = image.identifierObservations?.find(item => item.detectionIndex === position);
      const reading = observation?.lastOcrRetry ?? observation?.ocr;
      if (reading?.status === "recognized" && reading.text?.trim() && reading.text.length <= 160 && !savedLink?.recordId) {
        candidates[key] = { ...display(matchIdentifier(records, reading.text, true)), identifierEntered: reading.text };
      }
      if (savedLink) { links[key] = snapshot(savedLink); continue; }
      if (observation && !observation.manualAssociation && !observation.lastOcrRetry && eligibleAutomaticIdentifier(observation, image.detections.length)) {
        // Broader plate formatting is for review only. Keep the original exact consensus rule.
        const exact = display(matchIdentifier(records, observation.ocr.text));
        links[key] = { ...(candidates[key]?.status === "ambiguous" ? empty("ambiguous") : exact),
          method: "automatic-ocr", identifierEntered: observation.ocr.text };
        if (links[key].recordId) delete candidates[key];
        continue;
      }
      // An unreadable, single-engine or conflicting plate observation must not fall
      // through to a generic class-to-record binding.
      if (observation) { links[key] = empty(); continue; }
      const classId = bound.bindings.get(detection.classIndex);
      const correctName = bound.mapping?.get(detection.classIndex) === detection.className;
      const row = correctName && classId ? association.get(classId) : null;
      links[key] = row ? row.objectClass.active ? display(matchClass(row.record as KnowledgeRecordData, true)) : empty("archived-or-unavailable") : empty();
    }
  }
  return { projectName: project?.name, candidates, fields: fields.map((item) => ({ key: item.key, label: item.label, visibleInInspector: item.visibleInInspector })), links, projectId, modelName: bound.model?.name ?? null };
}
export async function snapshotPredictions(jobId: string) {
  const job = await db.job.findUnique({ where: { id: jobId } });
  if (!job || job.type !== "ANALYSIS" || job.state !== "COMPLETED") return;
  let config: { modelId?: string } = {}, refs: { predictions?: PredictionInput } = {};
  try { config = JSON.parse(job.configurationJson); refs = JSON.parse(job.artifactRefsJson ?? "{}"); } catch { return; }
  if (!config.modelId || !refs.predictions) return;
  const view = await knowledgeForPredictions(job.projectId, config.modelId, refs.predictions, undefined, true);
  const writes = refs.predictions.images.flatMap((image, imageIndex) => image.imageId ? image.detections.map((detection, position) => {
    const link = view.links[`${imageIndex}:${position + 1}`];
    return db.knowledgeDetectionLink.upsert({ where: { jobId_imageId_detectionIndex: { jobId, imageId: image.imageId!, detectionIndex: position } }, update: {}, create: {
      projectId: job.projectId, jobId, imageId: image.imageId!, detectionIndex: position, classKey: String(detection.classIndex), status: link.status, method: link.method,
      recordId: link.recordId, identifierEntered: link.identifierEntered ?? null, recordSnapshotJson: link.recordId ? JSON.stringify({ identifier: link.recordIdentifier, name: link.recordName, description: link.description, values: link.values }) : null,
    } });
  }) : []);
  await db.$transaction(writes);
}
export async function identifierMatch(projectId: string, identifier: string, plate = false) {
  const records = await db.knowledgeEntry.findMany({ where: { projectId, identifierKey: { in: plate ? identifierVariants(identifier) : [identifierKey(identifier)] } } });
  return display(matchIdentifier(records, identifier, plate));
}
