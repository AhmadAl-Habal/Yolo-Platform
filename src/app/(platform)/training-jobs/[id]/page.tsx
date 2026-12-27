import { publicJobError } from "@/server/ai/public-job-error";
import { notFound } from "next/navigation";
import { I18nJobName, I18nText } from "@/components/language-provider";
import { TrainingJobDetail } from "@/components/training-job-detail";
import { db } from "@/server/db/client";
import { jobDisplayName } from "@/server/jobs/display-name";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await db.job.findUnique({ where: { id } });
  if (!job || job.type !== "TRAINING") notFound();
  return <div className="space-y-6"><header><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400"><I18nText message="training"/></p><h1 className="mt-1 text-2xl font-semibold tracking-tight"><I18nJobName name={job.name} type={job.type} createdAt={job.createdAt}/></h1><p className="mt-1 max-w-3xl text-sm text-muted"><I18nText message="jobMonitorDescription"/></p></header>
    <TrainingJobDetail initial={{ id: job.id, displayName: jobDisplayName(job), name: job.name, createdAt: job.createdAt.toISOString(), state: job.state, progress: job.progress, error: publicJobError(job.error),
      startedAt: job.startedAt?.toISOString() ?? null, finishedAt: job.finishedAt?.toISOString() ?? null }}/></div>;
}
