import { I18nText } from "@/components/language-provider";
export default function PlatformLoading() {
  return <div role="status" className="space-y-4"><p className="text-sm font-medium text-muted"><I18nText message="loadingWorkspace"/></p><div className="h-10 max-w-sm animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800"/><div className="grid gap-3 sm:grid-cols-2"><div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/></div></div>;
}
