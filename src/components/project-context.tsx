"use client";
import { useKnowledgeEnabled } from "@/components/optional-features";
import { createContext, useContext, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "./language-provider";

export const ProjectScope = createContext<(id: string) => void>(() => {});
export function useProjectScope(id?: string) {
  const set = useContext(ProjectScope);
  useEffect(() => {
    if (id === undefined) return;
    set(id);
    return () => set("");
  }, [id, set]);
}

export function scopedHref(path: string, id?: string, modelId?: string) {
  if (!id) return path;
  const key = path === "/knowledge-base" ? "project" : "projectId";
  if (!["/models", "/analysis-jobs", "/knowledge-base", "/results", "/quick-test"].includes(path)) return path;
  const query = new URLSearchParams({ [key]: id });
  if (modelId) query.set("modelId", modelId);
  return path + "?" + query;
}

export function KnowledgeLink({ projectId, name, recordId }: { projectId: string; name?: string; recordId?: string }) {
  const { t } = useLanguage();
  const enabled = useKnowledgeEnabled();
  if (!enabled) return null;
  const href = scopedHref("/knowledge-base", projectId);
  return <Link className="text-sm font-medium text-blue-700 underline underline-offset-2 dark:text-blue-300" href={recordId ? href + "&record=" + encodeURIComponent(recordId) : href}>
    {t(recordId ? "reviewOpenRecord" : "knowledge")}{name && <> · <bdi>{name}</bdi></>}
  </Link>;
}
