"use client";

import { Images, ScanLine, CheckCircle2 } from "lucide-react";
import { useLanguage } from "./language-provider";
import { cn } from "@/lib/utils";

export function PredictionModes({ quick, change, batchCount, reviewing }: {
  quick: boolean; change: (quick: boolean) => void; batchCount: number; reviewing: boolean;
}) {
  const { t, locale } = useLanguage();
  return <div role="group" aria-label={t("predictionMode")} className="grid grid-cols-2 gap-2 sm:gap-3">
    {([false, true] as const).map(test => {
      const Icon = test ? ScanLine : Images;
      const active = quick === test;
      const title = t(test ? "uiQuickTest" : "predictionJobMode");
      return <button type="button" key={test ? "quick" : "job"} aria-label={title} aria-pressed={active}
        aria-controls={test ? "quick-panel" : "job-panel"} aria-describedby={test ? "quick-intro" : "job-intro"}
        onClick={() => change(test)}
        className={cn("min-w-0 rounded-xl border bg-card p-3 text-start transition-colors sm:p-4",
          active ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/50 dark:ring-blue-400" : "hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800")}>
        <span className="flex items-center gap-2 text-sm font-semibold sm:text-base">
          <Icon aria-hidden size={19} className={cn("shrink-0", active ? "text-blue-700 dark:text-blue-300" : "text-muted")}/>
          {title}{active && <CheckCircle2 size={17} aria-hidden className="ms-auto hidden shrink-0 text-blue-700 sm:block dark:text-blue-300"/>}
        </span>
        <span id={test ? "quick-intro" : "job-intro"} className="mt-1.5 block text-xs leading-5 text-muted sm:text-sm">{t(test ? "quickModeHint" : "jobModeHint")}</span>
        {test && reviewing && <span className="mt-1 block text-xs font-medium text-amber-800 dark:text-amber-300">{t("unsavedReview")}</span>}
        {!test && batchCount > 0 && <span className="mt-1 block text-xs font-medium">{t("selected")} · {batchCount.toLocaleString(locale)}</span>}
      </button>;
    })}
  </div>;
}
