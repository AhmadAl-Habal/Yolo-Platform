"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { uploadFormData } from "@/lib/upload";

type Project = { id: string; name: string };
type ImportResult = { error?: string; version?: { status?: string; id?: string }; validation?: { issues?: Array<{ message?: string } | string> } };

export function DatasetImporter({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  async function submit(data: FormData) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setResult(null); setProgress(null); setStage("Uploading archive");
    try {
      const projectId = String(data.get("projectId") ?? "");
      if (!projectId) throw new Error("Choose a project first.");
      const response = await uploadFormData(`/api/projects/${projectId}/datasets/import`, data, { onProgress: setProgress, onUploaded: () => setStage("Validating archive and importing dataset") });
      const body = response.body as ImportResult;
      setResult(response.ok ? body : { error: body.error ?? "Import failed. Check the archive and try again." });
      setStage(response.ok ? "Import finished" : "Import failed");
      if (response.ok) router.refresh();
    } catch (error) { setResult({ error: error instanceof Error ? error.message : "Import failed." }); setStage("Import failed"); }
    finally { locked.current = false; setBusy(false); }
  }
  return <form action={submit} className="max-w-2xl space-y-4 rounded-xl border bg-card p-5 shadow-sm">
    <h2 className="font-semibold">Import a YOLO dataset</h2>
    <p className="text-sm text-muted">Choose the project and a ZIP containing its original class mapping and train/validation splits. The archive is checked before it becomes ready for training.</p>
    <label className="block text-sm font-medium">Project<select name="projectId" required className="mt-1 w-full rounded-md border bg-background p-2"><option value="">Choose a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
    <label className="block text-sm font-medium">Dataset name<input name="name" required maxLength={100} placeholder="e.g. Construction PPE" className="mt-1 w-full rounded-md border bg-background p-2"/></label>
    <FileDropzone name="archive" label="YOLO ZIP archive" hint=".zip file with data.yaml, images and labels" accept=".zip,application/zip,application/x-zip-compressed"/>
    <Button disabled={busy || projects.length === 0}>{busy && <LoaderCircle size={16} className="animate-spin"/>}{busy ? "Importing…" : "Import dataset"}</Button>
    {stage && <div role="status" className="space-y-1 text-sm"><p>{stage}{busy && stage === "Uploading archive" && progress !== null ? ` · ${progress}%` : ""}</p>{busy && stage === "Uploading archive" && progress !== null && <progress className="w-full" value={progress} max={100}/>}</div>}
    {result?.error && <p role="alert" className="text-sm text-red-600">{result.error}</p>}
    {result?.version && <div className="rounded-lg border p-3 text-sm"><p className="font-medium">Dataset status: {result.version.status ?? "Imported"}</p>{result.validation?.issues?.length ? <ul className="mt-2 list-inside list-disc text-amber-700 dark:text-amber-300">{result.validation.issues.map((issue, index) => <li key={index}>{typeof issue === "string" ? issue : issue.message ?? "Validation issue"}</li>)}</ul> : <p className="mt-1 text-muted">Open the imported version below to review its validation report. Refresh the list if it has not appeared yet.</p>}</div>}
  </form>;
}
