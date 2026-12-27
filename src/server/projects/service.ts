import { z } from "zod";
import { db } from "@/server/db/client";
import { recordActivity } from "@/server/activity";
import type { Prisma } from "@prisma/client";

export const projectInput = z.object({ name: z.string().trim().min(2, "Enter at least two characters for the project name.").max(80, "Use at most 80 characters for the project name."), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase English letters, numbers and single hyphens for the identifier.").max(80, "Use at most 80 characters for the identifier."), description: z.string().trim().max(500, "Use at most 500 characters for the description.").optional().nullable(), domainLabel: z.string().trim().max(80, "Use at most 80 characters for the domain label.").optional().nullable(), icon: z.string().trim().max(40).optional().nullable(), accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable() });
export type ProjectInput = z.infer<typeof projectInput>;

export class ProjectServiceError extends Error { constructor(public readonly code: "PROJECT_NOT_FOUND" | "PROJECT_CONFIRM_REQUIRED" | "PROJECT_HAS_DEPENDENCIES", message: string) { super(message); } }
export async function ownedProject(projectId: string) { const project = await db.project.findUnique({ where: { id: projectId } }); if (!project) throw new ProjectServiceError("PROJECT_NOT_FOUND", "Project not found."); return project; }
export async function createProject(input: ProjectInput, actorId?: string) { const value = projectInput.parse(input); const project = await db.project.create({ data: value }); await recordActivity("project.created", project.name, project.id, actorId); return project; }
export async function updateProject(id: string, input: Partial<ProjectInput>, actorId?: string) { await ownedProject(id); const value = projectInput.partial().parse(input); const project = await db.project.update({ where: { id }, data: value }); await recordActivity("project.updated", project.name, id, actorId); return project; }
export async function archiveProject(id: string, actorId?: string) { const project = await db.project.update({ where: { id }, data: { status: "ARCHIVED" } }); await recordActivity("project.archived", project.name, id, actorId); return project; }
type DependencyClient = Pick<Prisma.TransactionClient, "dataset" | "modelRecord" | "libraryImage" | "job" | "objectClass" | "imageSource" | "imageBatch" | "knowledgeField" | "knowledgeEntry" | "classKnowledgeAssociation">;
export async function projectDependencies(id: string, client: DependencyClient = db) {
  const [datasets, models, images, trainingJobs, analysisJobs, classes, sources, batches, fields, knowledgeEntries, knowledgeAssociations] = await Promise.all([
    client.dataset.count({ where: { projectId: id } }), client.modelRecord.count({ where: { projectId: id } }),
    client.libraryImage.count({ where: { projectId: id } }), client.job.count({ where: { projectId: id, type: "TRAINING" } }),
    client.job.count({ where: { projectId: id, type: "ANALYSIS" } }), client.objectClass.count({ where: { projectId: id } }),
    client.imageSource.count({ where: { projectId: id } }), client.imageBatch.count({ where: { projectId: id } }),
    client.knowledgeField.count({ where: { projectId: id } }),
    client.knowledgeEntry.count({ where: { projectId: id } }), client.classKnowledgeAssociation.count({ where: { projectId: id } }),
  ]);
  return { datasets, models, images, trainingJobs, analysisJobs, classes, sources, batches, fields, knowledgeEntries, knowledgeAssociations };
}
export async function restoreProject(id: string, actorId?: string) { const project = await db.project.update({ where: { id }, data: { status: "ACTIVE" } }); await recordActivity("project.restored", project.name, id, actorId); return project; }
export async function deleteProject(id: string, confirmedName: string, actorId?: string) {
  const project = await ownedProject(id);
  if (project.name !== confirmedName) throw new ProjectServiceError("PROJECT_CONFIRM_REQUIRED", "Enter the exact project name to confirm deletion.");
  await db.$transaction(async (tx) => {
    const dependencies = await projectDependencies(id, tx);
    if (Object.values(dependencies).some(Boolean)) throw new ProjectServiceError("PROJECT_HAS_DEPENDENCIES", "Project has associated resources. Archive it instead, or resolve the listed dependencies first.");
    await tx.activity.updateMany({ where: { projectId: id }, data: { projectId: null } });
    await tx.project.delete({ where: { id } });
  });
  await recordActivity("project.deleted", project.name, undefined, actorId);
  return project;
}
