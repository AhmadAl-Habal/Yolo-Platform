"use client";
import { I18nText, useLanguage } from "@/components/language-provider";


import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { uploadFormData } from "@/lib/upload";
import { datasetImportErrorKey } from "@/lib/dataset-import-messages";
import type { MessageKey } from "@/lib/i18n";
import { DatasetIssue } from "@/components/dataset-issue";
import { safeDatasetIssuePath } from "@/lib/dataset-issues";
import { StatusBadge } from "@/components/ui/status-badge";

type Project = { id: string; name: string };
type ImportResult = { code?: string; error?: string; errorKey?: MessageKey; issue?: { code?: string; message: string; path?: string }; fields?: Record<string, string>; version?: { status?: string; id?: string }; validation?: { issues?: Array<{ code?: string; path?: string; message?: string } | string> } };

export function DatasetImporter({ projects, initialProjectId }: { projects: Project[]; initialProjectId?: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState<MessageKey | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const data = new FormData(event.currentTarget);
    locked.current = true; setBusy(true); setResult(null); setProgress(null); setStage("importUploading");
    try {
      const projectId = String(data.get("projectId") ?? "");
      if (!projectId) { setResult({ errorKey: "importChooseProject" }); setStage("importStatusFailed"); return; }
      const response = await uploadFormData(`/api/projects/${projectId}/datasets/import`, data, { onProgress: setProgress, onUploaded: () => setStage("importValidating") });
      const body = response.body as ImportResult;
      setResult(response.ok ? body : { errorKey: datasetImportErrorKey(response.status === 413 ? "ARCHIVE_TOO_LARGE" : body.code), fields: body.fields, code: body.code, issue: body.issue });
      setStage(response.ok ? "importFinished" : "importStatusFailed");
      if (response.ok) router.refresh();
    } catch { setResult({ errorKey: "importNetwork" }); setStage("importStatusFailed"); }
    finally { locked.current = false; setBusy(false); }
  }
  return <form onSubmit={submit} className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
    <h2 className="font-semibold"><I18nText message="datasetImportTitle"/></h2>
    <p className="text-sm text-muted">{t("importHelp")}</p>
    {!projects.length && <Link href="/projects" className="block text-sm font-medium text-accent underline">{t("needProjectFirst")}</Link>}
    <fieldset disabled={busy} className="min-w-0 space-y-4">
    <label className="block text-sm font-medium"><I18nText message="datasetProject"/><select name="projectId" required defaultValue={initialProjectId ?? ""} className="mt-1 w-full rounded-md border bg-background p-2"><option value=""><I18nText message="datasetChooseProject"/></option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
    <label className="block text-sm font-medium"><I18nText message="datasetNameLabel"/><input name="name" required maxLength={100} aria-invalid={!!result?.fields?.name} placeholder={t("accessEGConstructionPpe")} className="mt-1 w-full rounded-md border bg-background p-2"/>{result?.fields?.name && <span className="mt-1 block text-xs text-red-600">{t("importNameInvalid")}</span>}</label>
    <FileDropzone name="archive" label={t("importArchiveLabel")} hint={t("importArchiveHint")} accept=".zip,application/zip,application/x-zip-compressed" maxBytes={512 * 1024 * 1024}/>
    {result?.fields?.archive && <p className="text-xs text-red-600">{result.code === "ARCHIVE_REQUIRED" ? t("importArchiveRequired") : result.code === "ARCHIVE_TOO_LARGE" ? t("importArchiveLarge") : t("importFailed")}</p>}
    </fieldset>
    <Button disabled={busy || projects.length === 0}>{busy && <LoaderCircle size={16} className="animate-spin"/>}{t(busy ? "importBusy" : "importAction")}</Button>
    {stage && <div role="status" className="space-y-1 text-sm"><p>{t(stage)}{busy && stage === "importUploading" && progress !== null ? ` · ${progress}%` : ""}</p>{busy && stage === "importUploading" && progress !== null && <progress aria-label={t("importUploading")} className="w-full" value={progress} max={100}/>}</div>}
    {result?.errorKey && !result.issue && <p role="alert" className="text-sm text-red-600">{t(result.errorKey)}</p>}
    {result?.issue && <p role="alert" className="text-sm text-red-600"><DatasetIssue code={result.issue.code} message={result.issue.message}/>{safeDatasetIssuePath(result.issue.path) && <> · <bdi dir="auto">{safeDatasetIssuePath(result.issue.path)}</bdi></>}</p>}
    {result?.error && <details className="text-sm"><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{result.error}</p></details>}
    {result?.version && <div className="rounded-lg border p-3 text-sm"><p className="font-medium">{t("importDatasetStatus")}: <StatusBadge status={result.version.status ?? "Registered"}/></p>{result.version.id && <Link className="mt-2 inline-flex text-sm font-semibold text-accent underline" href={`/datasets/${result.version.id}`}>{t("openImport")}</Link>}{result.validation?.issues?.length ? <ul className="mt-2 list-inside list-disc text-amber-700 dark:text-amber-300">{result.validation.issues.map((issue, index) => <li key={index}>{typeof issue === "string" ? <DatasetIssue message={issue}/> : <><DatasetIssue code={issue.code} message={issue.message ?? t("importValidationIssue")}/>{safeDatasetIssuePath(issue.path) && <> · <bdi dir="auto">{safeDatasetIssuePath(issue.path)}</bdi></>}</>}</li>)}</ul> : <p className="mt-1 text-muted"><I18nText message="datasetImportHelp"/></p>}</div>}
  </form>;
}
