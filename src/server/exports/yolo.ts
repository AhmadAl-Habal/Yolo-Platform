import { createHash } from "node:crypto";
import { openAsBlob } from "node:fs";
import { crc32 } from "node:zlib";
import { imageSize } from "image-size";
import { z } from "zod";
import { db } from "@/server/db/client";
import { authorizedStoredFile } from "@/server/storage/service";
import { exportCounts } from "@/lib/yolo-export";
import { StoredZip } from "./stored-zip";

export class ExportProblem extends Error {
  constructor(readonly code: "RESULT_UNAVAILABLE" | "SOURCE_UNAVAILABLE" | "INVALID_LABELS" | "EXPORT_TOO_LARGE") {
    super(code);
  }
}
const invalid = () => new ExportProblem("INVALID_LABELS");
const missing = () => new ExportProblem("SOURCE_UNAVAILABLE");
const detection = z.object({
  classIndex: z.number().int().nonnegative(), className: z.string(),
  boxPixelsXYXY: z.tuple([z.number(), z.number(), z.number(), z.number()]),
});
const imagesSchema = z.array(z.object({
  imageId: z.string().min(1), sourceSha256: z.string().optional(), width: z.number().int().positive(), height: z.number().int().positive(),
  detections: z.array(detection),
})).min(1).max(100);
const configSchema = z.object({ modelId: z.string().min(1), imageIds: z.array(z.string()).min(1).max(100) });
const mappingSchema = z.array(z.object({
  index: z.number().int().nonnegative(), name: z.string().min(1).refine(s => !!s.trim() && !/[\r\n\0]/.test(s)),
})).nonempty();

function annotation(item: z.infer<typeof detection>, names: string[], width: number, height: number) {
  const [x1, y1, x2, y2] = item.boxPixelsXYXY;
  if (names[item.classIndex] !== item.className || x1 < 0 || y1 < 0 || x2 > width || y2 > height || x2 <= x1 || y2 <= y1) throw invalid();
  // Round inward to avoid turning an edge-touching box into an out-of-bounds label.
  const axis = (start: number, end: number, size: number) => {
    const center = Number(((start + end) / (2 * size)).toFixed(10));
    const length = Math.min((end - start) / size, 2 * center, 2 * (1 - center));
    const span = Math.floor(length * 1e10) / 1e10;
    if (span <= 0) throw invalid();
    return [center, span];
  };
  const [x,w] = axis(x1,x2,width), [y,h] = axis(y1,y2,height);
  return [item.classIndex,x,y,w,h].join(" ");
}

function json(data: string | null) {
  try { return JSON.parse(data ?? "null"); } catch { throw invalid(); }
}

export async function predictionZip(id: string, includeTest: boolean, signal: AbortSignal) {
  const job = await db.job.findFirst({
    where: { id, type: "ANALYSIS", state: "COMPLETED" },
    select: { projectId: true, configurationJson: true, artifactRefsJson: true },
  });
  if (!job) throw new ExportProblem("RESULT_UNAVAILABLE");
  const refs = json(job.artifactRefsJson);
  const config = configSchema.safeParse(json(job.configurationJson));
  const result = imagesSchema.safeParse(refs?.predictions?.images);
  if (!config.success || !result.success) throw invalid();
  const { imageIds, modelId } = config.data;
  const byId = new Map(result.data.map(i=>[i.imageId,i]));
  if (byId.size !== result.data.length || byId.size !== imageIds.length || imageIds.some(key=>!byId.has(key))) throw invalid();

  // Prefer the historical engine manifest. Older jobs may only reference a registry entry.
  const snapshot = refs.modelManifest?.classMapping;
  const model = snapshot == null ? await db.modelRecord.findFirst({
    where: { id: modelId, projectId: job.projectId }, select: { classMappingJson: true },
  }) : null;
  const mapping = mappingSchema.safeParse(snapshot ?? json(model?.classMappingJson ?? null));
  if (!mapping.success) throw invalid();
  const ordered = mapping.data.sort((a,b) => a.index - b.index);
  const names = ordered.map(item=>item.name);
  if (new Set(names).size !== names.length || ordered.some((cls,index)=>cls.index !== index)) throw invalid();

  const sources = await db.libraryImage.findMany({
    where: { projectId: job.projectId, id: { in: imageIds } },
    select: { id: true, storageKey: true, hash: true, bytes: true },
    orderBy: { hash: "asc" },
  });
  if (sources.length !== byId.size || new Set(sources.map(s=>s.hash)).size !== sources.length) throw missing();
  const counts = exportCounts(sources.length,includeTest);
  // Seed training, then validation and test with a positive example when
  // available. Keep hash order otherwise, independent of viewer or DB order.
  const starts = [0, counts.train, counts.train + counts.valid].filter(i=>i<sources.length);
  const positives = sources.filter(s => byId.get(s.id)!.detections.length).slice(0,starts.length);
  const orderedSources = sources.filter(source => !positives.includes(source));
  positives.forEach((source,i)=>orderedSources.splice(starts[i],0,source));
  const zip = new StoredZip();
  const notice = "Model-generated pseudo-labels. Review annotations and split suitability before training.";
  const paths = ["train: train/images", ...(counts.valid ? ["val: valid/images"] : []), ...(counts.test ? ["test: test/images"] : [])];
  const note = counts.valid ? "Empty labels represent images without detections." : "Single example only. Add independent validation images before training.";
  zip.add("data.yaml", ["# " + notice, "# " + note, ...paths, "nc: " + names.length, "names:",
    ...names.map((name,i)=> "  " + i + ": " + JSON.stringify(name)), ""].join("\n"));

  const limit = 512 * 1024 * 1024;
  let total = 0;
  for (const [i, source] of orderedSources.entries()) {
    signal.throwIfAborted();
    const prediction = byId.get(source.id)!;
    if (prediction.sourceSha256 && prediction.sourceSha256 !== source.hash) throw missing();
    const parts = source.storageKey.split("/");
    if (parts.length !== 2 || parts[0] !== job.projectId) throw missing();
    const file = await authorizedStoredFile("images",job.projectId,parts[1]).catch(()=>{throw missing();});
    const blob = await openAsBlob(file).catch(()=>{throw missing();});
    if (!blob.size || blob.size !== source.bytes || blob.size > 64 * 1024 * 1024) throw missing();
    if ((total += blob.size) > limit) throw new ExportProblem("EXPORT_TOO_LARGE");
    const bytes = new Uint8Array(await blob.arrayBuffer().catch(()=>{throw missing();}));
    if (createHash("sha256").update(bytes).digest("hex") !== source.hash) throw missing();
    let size;
    try { size = imageSize(bytes); } catch { throw missing(); }
    if (!size.type || !["jpg","png","bmp","webp"].includes(size.type)) throw missing();
    if (size.width !== prediction.width || size.height !== prediction.height) throw invalid();
    const labels = prediction.detections.map(d=>annotation(d,names,size.width,size.height));
    const split = i < counts.train ? "train" : i < counts.train + counts.valid ? "valid" : "test";
    const stem = "image_" + String(i + 1).padStart(4,"0");
    zip.add(split + "/images/" + stem + "." + size.type, { blob, crc: crc32(bytes) });
    zip.add(split + "/labels/" + stem + ".txt", labels.length ? labels.join("\n") + "\n" : "");
  }
  const archive = zip.finish();
  if (archive.size > limit) throw new ExportProblem("EXPORT_TOO_LARGE");
  return { archive, counts };
}
