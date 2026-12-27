"use client";
import { useLanguage } from "@/components/language-provider";

export default function Loading() {
  const { t } = useLanguage();
  return <div className="space-y-5" role="status" aria-label={t("evaluationLoading")}><div className="h-7 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800"/><div className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/>)}</div><span className="sr-only">{t("evaluationLoadingSaved")}</span></div>;
}
