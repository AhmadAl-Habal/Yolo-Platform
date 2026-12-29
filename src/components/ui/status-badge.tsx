"use client";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/language-provider";
import type { MessageKey } from "@/lib/i18n";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const { t } = useLanguage();
  const key = status.toUpperCase();
  const labels: Record<string, MessageKey> = { "READY FOR INFERENCE": "statusReadyInference", DOWNLOADING: "weightsDownloading", CANCELLING: "statusCancelling", DRAFT: "statusDraft", INVALID: "statusInvalid", "MISSING ARTIFACT": "statusMissingArtifact", "FAILED VALIDATION": "statusFailedValidation", INCOMPATIBLE: "statusIncompatible", "ENGINE OFFLINE": "statusEngineOffline", READY: "ready", ACTIVE: "active", VALIDATED: "validated", COMPLETED: "completed", CONNECTED: "connected", RUNNING: "running", QUEUED: "queued", FAILED: "failed", UNAVAILABLE: "unavailable", DISCONNECTED: "disconnected", CANCELLED: "cancelled", INTERRUPTED: "interrupted", ARCHIVED: "archived", REGISTERED: "registered", UNVERIFIED: "unverified", INSTALLED: "installed", "NOT-INSTALLED": "notInstalled", NOT_INSTALLED: "notInstalled" };
  const color = ["READY", "READY FOR INFERENCE", "ACTIVE", "VALIDATED", "COMPLETED", "INSTALLED", "CONNECTED"].includes(key) ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
    : key === "QUEUED" ? "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
    : key === "CANCELLED" ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
    : ["RUNNING", "DOWNLOADING", "CANCELLING", "DRAFT"].includes(key) ? "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
      : ["FAILED", "INVALID", "UNAVAILABLE", "DISCONNECTED", "MISSING ARTIFACT", "FAILED VALIDATION", "INCOMPATIBLE"].includes(key) ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
        : ["INTERRUPTED", "ARCHIVED", "REGISTERED", "UNVERIFIED", "ENGINE OFFLINE"].includes(key) ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          : "border-border bg-background text-muted";
  return <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize", color, className)}>{labels[key] ? t(labels[key]) : status.toLowerCase().replaceAll("_", " ").replaceAll("-", " ")}</span>;
}
