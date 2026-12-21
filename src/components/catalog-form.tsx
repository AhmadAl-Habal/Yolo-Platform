"use client";
import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { uploadFormData } from "@/lib/upload";
type Project = { id: string; name: string };
type Kind = "model" | "images" | "class" | "source" | "field";
const labels: Record<Kind, string> = { model: "Register model", images: "Upload images", class: "Create class", source: "Create image source", field: "Add knowledge field" };
const input = "mt-1 w-full rounded-md border bg-background p-2";
export function CatalogForm({ projects, kind }: { projects: Project[]; kind: Kind }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), locked = useRef(false);
  const [message, setMessage] = useState(""), [stage, setStage] = useState(""), [progress, setProgress] = useState<number | null>(null);
  const model = kind === "model", images = kind === "images", field = kind === "field";
  async function submit(data: FormData) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setMessage(""); setProgress(null); data.set("kind", kind);
    try {
      const projectId = String(data.get("projectId") ?? "");
      if (!projectId) throw new Error("Choose a project first.");
      const artifact = data.get("artifact");
      const hasFile = images || (model && artifact instanceof File && artifact.size > 0);
      setStage(hasFile ? "Uploading files" : "Saving");
      const response = await uploadFormData(`/api/projects/${projectId}/catalog`, data, { onProgress: hasFile ? setProgress : undefined, onUploaded: () => setStage(hasFile ? "Processing files" : "Saving") });
      const value = response.body as { error?: string } | unknown[];
      if (!response.ok) throw new Error(!Array.isArray(value) && value.error ? value.error : "The server could not save this item.");
      if (images) {
        const added = Array.isArray(value) ? value.length : 0;
        const duplicates = Number(response.headers.get("x-duplicate-count") ?? 0), rejected = Number(response.headers.get("x-rejected-count") ?? 0);
        setMessage(`${added} image(s) added.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ""}${rejected ? ` ${rejected} invalid file(s) skipped.` : ""}`);
      } else setMessage(`${labels[kind]} saved.`);
      setStage("Complete");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed."); setStage("Failed"); }
    finally { locked.current = false; setBusy(false); }
  }
  return <form action={submit} className="max-w-xl space-y-4 rounded-xl border bg-card p-5 shadow-sm"><h2 className="font-semibold">{labels[kind]}</h2>
    <label className="block text-sm font-medium">Project<select name="projectId" required className={input}><option value="">Choose a project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    {images ? <><label className="block text-sm font-medium">Batch name (optional)<input name="batchName" className={input}/></label><FileDropzone name="images" label="Images" hint="PNG, JPEG, WebP or BMP · up to 25 MB per image" accept="image/png,image/jpeg,image/webp,image/bmp" multiple maxBytes={25 * 1024 * 1024}/></> : <>
      {model && <><label className="block text-sm font-medium">Model name<input required name="name" className={input}/></label><label className="block text-sm font-medium">Version<input required name="version" className={input}/></label><label className="block text-sm font-medium">Format<select name="format" className={input}><option value="PYTORCH">PyTorch</option><option value="ONNX">ONNX</option><option value="OPENVINO">OpenVINO</option></select></label><FileDropzone name="artifact" label="Model artifact" hint="Choose an existing model file. Imported models require validation before inference." accept=".pt,.pth,.onnx,.xml,.bin" required={false}/></>}
      {kind === "class" && <><label className="block text-sm font-medium">Class name<input required name="name" className={input}/></label><p className="text-xs text-muted">A distinct project color is assigned automatically. You can change it below.</p></>}
      {kind === "source" && <label className="block text-sm font-medium">Source name<input required name="name" className={input}/></label>}
      {field && <><label className="block text-sm font-medium">Field key<input required name="key" className={input}/></label><label className="block text-sm font-medium">Label<input required name="label" className={input}/></label><label className="block text-sm font-medium">Type<select name="type" className={input}><option value="TEXT">Text</option><option value="NUMBER">Number</option><option value="BOOLEAN">Yes / No</option><option value="SELECT">Select</option></select></label></>}
    </>}
    <Button disabled={busy || projects.length === 0}>{busy && <LoaderCircle size={16} className="animate-spin"/>}{busy ? "Working…" : labels[kind]}</Button>
    {stage && <div role="status" className="text-sm"><p>{stage}{busy && stage === "Uploading files" && progress !== null ? ` · ${progress}%` : ""}</p>{busy && stage === "Uploading files" && progress !== null && <progress className="w-full" value={progress} max={100}/>}</div>}
    {message && <p role={stage === "Failed" ? "alert" : "status"} className={`text-sm ${stage === "Failed" ? "text-red-600" : "text-muted"}`}>{message}</p>}
  </form>;
}
