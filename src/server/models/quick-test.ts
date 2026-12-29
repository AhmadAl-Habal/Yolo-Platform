import { db } from "@/server/db/client";
import { verifyTrustedModel } from "@/server/models/readiness";

// Query once per set of references, not per history row. Never infer readiness
// from a completed training job, historical evaluation or database status alone.
export async function readyModelProjects(ids: string[]) {
  const projects = new Map<string,string>();
  if (!ids.length) return projects;
  const candidates = await db.modelRecord.findMany({
    where: { id: {in: [...new Set(ids)]}, project:{status:"ACTIVE"}, archivedAt:null,
      status:"VALIDATED", artifactKey:{not:null} },
    select: {id:true, projectId:true, format:true, architecture:true, status:true, classMappingJson:true, artifactKey:true},
  });
  for (const model of candidates) {
    if ((await verifyTrustedModel(model)).ready) projects.set(model.id, model.projectId);
  }
  return projects;
}
