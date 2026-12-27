"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";

export default function PlatformError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLanguage();
  return <section role="alert" className="max-w-2xl rounded-xl border bg-card p-6 shadow-sm"><h1 className="text-lg font-semibold">{t("pageLoadFailed")}</h1><p className="mt-2 text-sm leading-6 text-muted">{t("pageLoadHelp")}</p><div className="mt-4 flex flex-wrap items-center gap-3"><Button type="button" onClick={reset}>{t("tryAgain")}</Button><Link href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-300">{t("returnDashboard")}</Link></div></section>;
}
