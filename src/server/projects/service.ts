import { z } from "zod";
import { db } from "@/server/db/client";
import { recordActivity } from "@/server/activity";

export const projectInput = z.object({ name: z.string().trim().min(2).max(80), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80), description: z.string().trim().max(500).optional().nullable(), domainLabel: z.string().trim().max(80).optional().nullable(), icon: z.string().trim().max(40).optional().nullable(), accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable() });
export type ProjectInput = z.infer<typeof projectInput>;

export async function ownedProject(projectId: string) { const project = await db.project.findUnique({ where: { id: projectId } }); if (!project) throw new Error("Project not found."); return project; }
export async function createProject(input: ProjectInput, actorId?: string) { const value = projectInput.parse(input); const project = await db.project.create({ data: value }); await recordActivity("project.created", project.name, project.id, actorId); return project; }
export async function updateProject(id: string, input: Partial<ProjectInput>, actorId?: string) { await ownedProject(id); const value = projectInput.partial().parse(input); const project = await db.project.update({ where: { id }, data: value }); await recordActivity("project.updated", project.name, id, actorId); return project; }
export async function archiveProject(id: string, actorId?: string) { const project = await db.project.update({ where: { id }, data: { status: "ARCHIVED" } }); await recordActivity("project.archived", project.name, id, actorId); return project; }
export async function deleteProject(id: string, actorId?: string) { const project = await ownedProject(id); await db.project.delete({ where: { id } }); await recordActivity("project.deleted", project.name, undefined, actorId); return project; }
