import { formatUtcDate } from "@/lib/model-presentation";

export function jobDisplayName(job: { id: string; name: string | null; type: string; createdAt: Date }) {
  const name = job.name?.trim();
  if (name) return name;
  return `${job.type === "TRAINING" ? "Training job" : "Analysis job"} · created ${formatUtcDate(job.createdAt, true)}`;
}
