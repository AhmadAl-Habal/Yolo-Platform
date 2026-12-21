import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const key = status.toUpperCase();
  const color = ["READY", "READY FOR INFERENCE", "ACTIVE", "VALIDATED", "COMPLETED", "CONNECTED"].includes(key) ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
    : ["RUNNING", "QUEUED", "DRAFT"].includes(key) ? "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
      : ["FAILED", "INVALID", "UNAVAILABLE", "DISCONNECTED"].includes(key) ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
        : ["CANCELLED", "INTERRUPTED", "ARCHIVED", "REGISTERED"].includes(key) ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          : "border-border bg-background text-muted";
  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize", color, className)}>{status.toLowerCase().replaceAll("_", " ")}</span>;
}
