"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { trainingConfigValue } from "@/lib/training-config-value";
import { deviceLabel, type Settings } from "@/lib/training-summary";

const labels = {
  architecture: "uiArchitecture", init_mode: "uiInitialization", epochs: "configuredEpochsLabel",
  imgsz: "uiImageSize", batch: "batchSizeLabel", workers: "uiWorkers", device: "uiDevice",
  optimizer: "uiOptimizer", lr0: "uiLearningRate",
} as const;

export function TrainingConfiguration({ settings, autoConfig }: { settings: Settings; autoConfig?: Record<string, string> }) {
  const { t, locale } = useLanguage();
  return <dl className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
    {(Object.keys(labels) as Array<keyof Settings>).map(key => {
      const value = settings[key];
      const automatic = autoConfig?.[key];
      const label = key === "device" ? deviceLabel(value) : key === "architecture" ? String(value ?? "").toUpperCase()
        : value == null ? null : trainingConfigValue(locale, key, value);
      return <div key={key} className="min-w-0 rounded-lg border bg-background px-3 py-2 [overflow-wrap:anywhere]">
        <dt className="text-xs text-muted">{t(labels[key])}</dt>
        <dd className="mt-1 text-sm font-semibold">{automatic ? <>{t("evaluationAutoSelected")} · <bdi>{automatic}</bdi></>
          : <bdi>{label || t("unavailable")}</bdi>}</dd>
      </div>;
    })}
  </dl>;
}

export function FineTuneLink({ modelId }: { modelId: string }) {
  const { t } = useLanguage();
  return <span className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm">
    <Link className="font-medium hover:underline" href={`/training-jobs?fromModelId=${encodeURIComponent(modelId)}`}>
      {t("uiFineTuneThisModel")}<span className="sr-only">. {t("fineTuneExplanation")}</span>
    </Link>
    <Tooltip label={t("uiFineTuneThisModel")} content={t("fineTuneExplanation")} className="size-5 text-muted"><Info size={15}/></Tooltip>
  </span>;
}
