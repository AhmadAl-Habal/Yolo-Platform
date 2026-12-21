import { db } from "@/server/db/client";
export async function recordActivity(action: string, detail?: string, projectId?: string, actorId?: string) { await db.activity.create({ data: { action, detail, projectId, actorId } }); }
