"use client";

import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLanguage();
  return <div className="rounded-xl border bg-card p-8"><h1 className="text-lg font-semibold">{t("evaluationLoadError")}</h1><p className="mt-2 text-sm text-muted">{t("evaluationLoadErrorHelp")}</p><Button className="mt-4" onClick={reset}>{t("datasetTryAgain")}</Button></div>;
}
