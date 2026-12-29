"use client";
import { createContext, useContext } from "react";
import Link from "next/link";
import { ScanLine } from "lucide-react";
import { I18nText } from "@/components/language-provider";

// Prediction history sits inside the studio. Open its shortcut without a
// route remount so that files, review state and running work are preserved.
export const StudioShortcut = createContext<((projectId:string,modelId:string)=>void) | null>(null);

export function QuickTestLink({ modelId, projectId }: { modelId: string; projectId?: string | null }) {
  const open = useContext(StudioShortcut);
  if (!projectId) return <span className="text-xs text-muted"><I18nText message="testUnavailable"/></span>;
  const query = new URLSearchParams({modelId,projectId});
  return <Link href={"/quick-test?" + query} onNavigate={open ? event=>{ event.preventDefault(); open(projectId,modelId); } : undefined} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900">
    <ScanLine size={16} aria-hidden/><I18nText message="uiQuickTest"/>
  </Link>;
}
