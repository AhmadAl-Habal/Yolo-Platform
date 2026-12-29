"use client";
import { useFeature, useKnowledgeEnabled } from "@/components/optional-features";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { ActionError } from "@/lib/action-error";
import { jobErrorMessageKey } from "@/lib/job-validation-message";

const dependencyKeys: Record<string, MessageKey> = { datasets: "overviewDatasets", models: "overviewRegisteredModels", images: "overviewUploadedImages", trainingJobs: "predictionTrainingJobs", analysisJobs: "predictionJobs", classes: "labelClasses", sources: "uiSources", batches: "uiBatches", fields: "overviewFields", knowledgeEntries: "overviewRecords", knowledgeAssociations: "overviewAssociations" };
type Project = { id: string; name: string; description: string | null; domainLabel: string | null; status: string };
export function ProjectEditor({ project, dependencies }: { project: Project; dependencies: Record<string, number> }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState(project.name), [description, setDescription] = useState(project.description ?? ""), [domain, setDomain] = useState(project.domainLabel ?? ""), [error, setError] = useState<MessageKey | null>(null), [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const knowledge = useKnowledgeEnabled();
  const sources = useFeature("sources");
  // All dependencies still prevent deletion, including hidden ones.
  const total = Object.values(dependencies).reduce((sum, value) => sum + value, 0);
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy) return; setError(null); setSaved(false);
    if (name.trim().length < 2 || name.trim().length > 80) { setError("projectNameRange"); return; }
    setBusy(true);
    try { const response = await fetch(`/api/projects/${project.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim(), description: description.trim() || null, domainLabel: domain.trim() || null }) }); const value = await response.json(); if (!response.ok) { setError(jobErrorMessageKey(value.code) ?? "projectSaveFailed"); return; } setSaved(true); router.refresh(); }
    catch { setError("projectSaveFailed"); } finally { setBusy(false); }
  }
  async function changeStatus() { try { const response = await fetch(`/api/projects/${project.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: project.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" }) }); if (!response.ok) throw new ActionError(jobErrorMessageKey((await response.json()).code) ?? "projectSaveFailed"); window.location.reload(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("projectSaveFailed"); } }
  async function remove() { try { const response = await fetch(`/api/projects/${project.id}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: project.name }) }); if (!response.ok) throw new ActionError(jobErrorMessageKey((await response.json()).code) ?? "projectSaveFailed"); router.push("/projects"); router.refresh(); } catch (reason) { throw reason instanceof ActionError ? reason : new ActionError("projectSaveFailed"); } }
  const input = "mt-1 block w-full rounded-md border bg-background p-2 text-sm";
  return <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">{t("projectSettings")}</h2><form onChange={() => setSaved(false)} onSubmit={save} className="mt-4 space-y-3"><label className="block text-sm">{t("projectDisplayName")}<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required className={input}/></label><label className="block text-sm">{t("projectDomain")}<input value={domain} onChange={(event) => setDomain(event.target.value)} maxLength={80} className={input}/></label><label className="block text-sm">{t("uiDescription")}<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} className={input}/></label>{error && <div role="alert" className="text-sm text-red-600">{t(error)}</div>}<div className="flex flex-wrap items-center gap-2"><Button disabled={busy} type="submit">{t(busy ? "working" : "projectSave")}</Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => { setName(project.name); setDomain(project.domainLabel ?? ""); setDescription(project.description ?? ""); setError(null); setSaved(false); }}>{t("cancel")}</Button>
      {saved && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{t("changesSaved")}</p>}</div></form><div className="mt-5 flex flex-wrap gap-2 border-t pt-4"><ConfirmAction label={t(project.status === "ACTIVE" ? "modelArchive" : "modelRestore")} title={`${t(project.status === "ACTIVE" ? "modelArchive" : "modelRestore")} ${project.name}?`} description={t("projectKeepResources")} onConfirm={changeStatus}/><ConfirmAction label={t("projectDeleteEmpty")} destructive title={`${t("modelDelete")} ${project.name}?`} description={total ? `${t("projectDeleteBlocked")} ${Object.entries(dependencies).filter(([kind, count]) => count && (sources || kind !== "sources") && (knowledge || !["fields", "knowledgeEntries", "knowledgeAssociations"].includes(kind))).map(([kind, count]) => `${formatCount(count, locale)} ${Object.hasOwn(dependencyKeys, kind) ? t(dependencyKeys[kind]) : kind}`).join(", ")}` : t("projectDeleteEmptyHelp")} disabled={total > 0} onConfirm={remove}/>{total > 0 && <p className="w-full text-xs text-muted">{t("blockedProjectHint")}</p>}</div></section>;
}
