"use client";
import { useLanguage } from "@/components/language-provider";
import { datasetIssueText } from "@/lib/dataset-issues";

/** Historical diagnostics remain stored; only known codes are shown as specific guidance. */
export function DatasetIssue({ code, message }: { code?: string; message: string }) {
  const { locale } = useLanguage();
  return <span dir="auto">{datasetIssueText(locale, code, message)}</span>;
}
