import { z } from "zod";
import { db } from "@/server/db/client";
const states = ["DRAFT", "QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"] as const;
export const jobDraftSchema = z.object({ projectId: z.string(), type: z.enum(["TRAINING", "ANALYSIS"]), configuration: z.record(z.string(), z.unknown()) });
export async function saveDraft(input: unknown) { const value = jobDraftSchema.parse(input); return db.job.create({ data: { projectId: value.projectId, type: value.type, state: "DRAFT", configurationJson: JSON.stringify(value.configuration) } }); }
export function canTransition(from: string, to: string) { return ({ DRAFT: ["QUEUED"], QUEUED: ["RUNNING", "CANCELLED"], RUNNING: ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"] } as Record<string, string[]>)[from]?.includes(to) ?? false; }
export { states };
