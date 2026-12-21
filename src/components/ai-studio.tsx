"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { uploadFormData } from "@/lib/upload";
import { formatUtcDate } from "@/lib/model-presentation";

type Project = { id: string; name: string };
type Dataset = { id: string; projectId: string; label: string };
type Model = { id: string; projectId: string; name: string; version: string };
type Image = { id: string; projectId: string; fileName: string };
type Job = { id: string; displayName: string; resultModelId?: string | null; type: string; state: string; progress: number; createdAt: string; startedAt?: string | null; configurationJson: string; error?: string | null; artifactRefsJson?: string | null; engine?: { epoch?: number; epochs?: number; elapsedSeconds?: number; estimatedRemainingSeconds?: number; latestMetrics?: Record<string, number> } };

export function AiStudio({ mode, projects, datasets = [], models = [], initialImages = [] }: { mode: "training" | "inference"; projects: Project[]; datasets?: Dataset[]; models?: Model[]; initialImages?: Image[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [datasetVersionId, setDatasetVersionId] = useState("");
  const [modelId, setModelId] = useState("");
  const [images, setImages] = useState(initialImages);
  const [selected, setSelected] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [engine, setEngine] = useState("Checking engine…");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submitLocked = useRef(false);
  const uploadLocked = useRef(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStage, setUploadStage] = useState("");
  const [trainingName, setTrainingName] = useState("");
  const [architecture, setArchitecture] = useState("yolo11n");
  const [epochs, setEpochs] = useState(3);
  const [imgsz, setImgsz] = useState(640);
  const [batch, setBatch] = useState(8);
  const [workers, setWorkers] = useState(2);
  const [device, setDevice] = useState("cuda");
  const [amp, setAmp] = useState(true);
  const [patience, setPatience] = useState(15);
  const [seed, setSeed] = useState(42);
  const [confidence, setConfidence] = useState(0.25);
  const [iou, setIou] = useState(0.45);

  useEffect(() => { fetch("/api/engine/status").then((r) => r.json()).then((value) => setEngine(value.health?.status === "ready" ? `Connected · ${value.hardware?.devices?.filter((d: { available: boolean }) => d.available).map((d: { name: string }) => d.name).join(", ") ?? "hardware unavailable"}` : "Engine disconnected")).catch(() => setEngine("Engine disconnected")); }, []);
  useEffect(() => { if (!projectId) return; let active = true; const refresh = () => fetch(`/api/jobs?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store" }).then((r) => r.json()).then((value) => { if (active && Array.isArray(value)) setJobs(value.filter((job: Job) => job.type === (mode === "training" ? "TRAINING" : "ANALYSIS"))); }).catch(() => {}); refresh(); const timer = setInterval(refresh, 4000); return () => { active = false; clearInterval(timer); }; }, [projectId, mode]);
  useEffect(() => { if (mode !== "inference" || !projectId) return; fetch(`/api/projects/${projectId}/catalog`).then((r) => r.json()).then((value) => { if (Array.isArray(value.images)) setImages(value.images); }).catch(() => {}); }, [projectId, mode]);

  async function submit() {
    if (submitLocked.current) return;
    submitLocked.current = true;
    setBusy(true); setMessage("");
    const body = mode === "training" ? { projectId, type: "TRAINING", name: trainingName.trim(), datasetVersionId, configuration: { architecture, epochs, imgsz, batch, workers, device, amp, patience, seed } }
      : { projectId, type: "ANALYSIS", modelId, imageIds: selected, configuration: { confidence, iou, device } };
    try { const response = await fetch("/api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const value = await response.json(); setMessage(response.ok ? `Submitted ${value.displayName}` : value.error ?? "Submission failed"); }
    catch { setMessage("The application could not reach the engine."); }
    finally { submitLocked.current = false; setBusy(false); }
  }

  async function upload(form: FormData) {
    if (uploadLocked.current) return;
    uploadLocked.current = true;
    form.set("kind", "images"); form.set("projectId", projectId);
    setBusy(true); setUploadProgress(null); setUploadStage("Uploading images");
    try { const response = await uploadFormData(`/api/projects/${projectId}/catalog`, form, { onProgress: setUploadProgress, onUploaded: () => setUploadStage("Processing images") }); const value = response.body as Image[] | { error?: string }; if (!response.ok) throw new Error(!Array.isArray(value) ? value.error : "Upload failed"); const added = Array.isArray(value) ? value : []; setImages((current) => [...added, ...current.filter((image) => !added.some((newImage) => newImage.id === image.id))]); setSelected(added.map((image) => image.id)); const duplicates = Number(response.headers.get("x-duplicate-count") ?? 0), rejected = Number(response.headers.get("x-rejected-count") ?? 0); setMessage(`${added.length} image(s) added.${duplicates ? ` ${duplicates} duplicate(s) skipped.` : ""}${rejected ? ` ${rejected} invalid file(s) skipped.` : ""}`); setUploadStage("Complete"); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Upload failed"); }
    finally { uploadLocked.current = false; setBusy(false); }
  }

  const choices = datasets.filter((item) => item.projectId === projectId);
  const modelChoices = models.filter((item) => item.projectId === projectId);
  const imageChoices = images.filter((item) => item.projectId === projectId);
  return <div className="space-y-6">
    <p className="text-sm text-muted">AI engine: <strong>{engine}</strong></p>
    <div className="max-w-2xl space-y-4 rounded-xl border bg-card p-5">
      {mode === "training" && <label className="block text-sm">Training Job Name<input className="mt-1 w-full rounded-md border bg-background p-2" type="text" maxLength={100} required value={trainingName} onChange={(event) => setTrainingName(event.target.value)} placeholder="e.g. PPE baseline · 50 epochs"/></label>}
      <label className="block text-sm">Project<select className="mt-1 w-full rounded-md border bg-background p-2" value={projectId} onChange={(event) => { setProjectId(event.target.value); setSelected([]); setDatasetVersionId(""); setModelId(""); }}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
      {mode === "training" ? <>
        <label className="block text-sm">Ready dataset <InfoTooltip term="dataset"/><select className="mt-1 w-full rounded-md border bg-background p-2" value={datasetVersionId} onChange={(event) => setDatasetVersionId(event.target.value)}><option value="">Select dataset</option>{choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border bg-background p-3 text-xs text-muted"><span>Architecture <InfoTooltip term="yolo"/></span><span>Pretrained weights <InfoTooltip term="pretrained"/></span><span>Epochs <InfoTooltip term="epochs"/></span><span>Image size <InfoTooltip term="imageSize"/></span><span>Batch <InfoTooltip term="batch"/></span><span>Workers <InfoTooltip term="workers"/></span><span>Patience <InfoTooltip term="patience"/></span><span>Seed <InfoTooltip term="seed"/></span><span>AMP <InfoTooltip term="amp"/></span><span>Device <InfoTooltip term={device === "cuda" ? "cuda" : "cpu"}/></span></div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Architecture<select className="mt-1 w-full rounded-md border bg-background p-2" value={architecture} onChange={(event) => setArchitecture(event.target.value)}><option value="yolo11n">YOLO11n</option><option value="yolo11s">YOLO11s</option></select></label><label className="text-sm">Epochs<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="1" max="500" value={epochs} onChange={(event) => setEpochs(Number(event.target.value))}/></label><label className="text-sm">Image size<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="64" max="2048" step="32" value={imgsz} onChange={(event) => setImgsz(Number(event.target.value))}/></label><label className="text-sm">Batch<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="1" value={batch} onChange={(event) => setBatch(Number(event.target.value))}/></label><label className="text-sm">Workers<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={workers} onChange={(event) => setWorkers(Number(event.target.value))}/></label><label className="text-sm">Patience<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={patience} onChange={(event) => setPatience(Number(event.target.value))}/></label><label className="text-sm">Seed<input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={seed} onChange={(event) => setSeed(Number(event.target.value))}/></label><label className="text-sm">Device<select className="mt-1 w-full rounded-md border bg-background p-2" value={device} onChange={(event) => setDevice(event.target.value)}><option value="cuda">CUDA</option><option value="cpu">CPU</option></select></label><label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={amp} onChange={(event) => setAmp(event.target.checked)}/>Mixed precision</label></div>
      </> : <>
        <label className="block text-sm">Ready for inference model<select className="mt-1 w-full rounded-md border bg-background p-2" value={modelId} onChange={(event) => setModelId(event.target.value)}><option value="">Select model</option>{modelChoices.map((model) => <option key={model.id} value={model.id}>{model.name} · {model.version}</option>)}</select></label>
        <form action={upload} className="space-y-2"><FileDropzone name="images" label="Upload images" hint="PNG, JPEG, WebP or BMP · up to 25 MB per image" accept="image/png,image/jpeg,image/webp,image/bmp" multiple maxBytes={25 * 1024 * 1024}/><Button type="submit" disabled={busy}>Upload images</Button>{uploadStage && <div role="status" className="text-sm text-muted"><p>{uploadStage}{busy && uploadStage === "Uploading images" && uploadProgress !== null ? ` · ${uploadProgress}%` : ""}</p>{busy && uploadStage === "Uploading images" && uploadProgress !== null && <progress className="w-full" value={uploadProgress} max={100}/>}</div>}</form>
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border bg-background p-2"><p className="text-sm font-medium">Select images ({selected.length})</p>{imageChoices.map((image) => <label key={image.id} className="flex min-w-0 items-center gap-2 rounded p-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"><input type="checkbox" checked={selected.includes(image.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, image.id] : current.filter((id) => id !== image.id))}/><span className="min-w-0 truncate">{image.fileName}</span></label>)}</div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Confidence <InfoTooltip term="confidence"/><input type="number" min="0" max="1" step="0.01" value={confidence} onChange={(event) => setConfidence(Number(event.target.value))} className="mt-1 w-full rounded-md border bg-background p-2"/></label><label className="text-sm">IoU <InfoTooltip term="iou"/><input type="number" min="0" max="1" step="0.01" value={iou} onChange={(event) => setIou(Number(event.target.value))} className="mt-1 w-full rounded-md border bg-background p-2"/></label><label className="text-sm">Device <InfoTooltip term={device === "cuda" ? "cuda" : "cpu"}/><select value={device} onChange={(event) => setDevice(event.target.value)} className="mt-1 w-full rounded-md border bg-background p-2"><option value="cuda">CUDA</option><option value="cpu">CPU</option></select></label></div>
      </>}
      <Button type="button" onClick={submit} disabled={busy || !projectId || engine.startsWith("Engine disconnected") || (mode === "training" ? !datasetVersionId || !trainingName.trim() : !modelId || !selected.length)}>{busy ? "Working…" : mode === "training" ? "Start real training" : "Analyze selected images"}</Button>
      <details className="rounded-lg border bg-background p-3 text-xs text-muted"><summary className="cursor-pointer font-medium text-foreground">{mode === "training" ? "Training concepts" : "Inference concepts"}</summary><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">{mode === "training" ? <><span>Learning rate <InfoTooltip term="learningRate"/></span><span>Optimizer <InfoTooltip term="optimizer"/></span><span>Checkpoint <InfoTooltip term="checkpoint"/></span><span>Overfitting <InfoTooltip term="overfitting"/></span><span>Box loss <InfoTooltip term="boxLoss"/></span><span>Classification loss <InfoTooltip term="classificationLoss"/></span><span>DFL loss <InfoTooltip term="dflLoss"/></span></> : <><span>Inference <InfoTooltip term="inference"/></span><span>NMS <InfoTooltip term="nms"/></span><span>Bounding box <InfoTooltip term="boundingBox"/></span><span>Detection <InfoTooltip term="detection"/></span></>}</div></details>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
    <section><h2 className="text-lg font-semibold">{mode === "training" ? "Training" : "Analysis"} jobs</h2><div className="mt-3 space-y-3">{jobs.map((job) => <div key={job.id} className="rounded-lg border bg-card p-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{job.displayName}</b><span className="flex items-center gap-2"><StatusBadge status={job.state}/>{job.progress}%</span></div><p className="mt-1 text-xs text-muted">{mode === "training" ? `Training date: ${job.startedAt ? formatUtcDate(job.startedAt, true) : "Not started"}` : `Created: ${formatUtcDate(job.createdAt, true)}`}{mode === "training" && (() => { try { const configuration = JSON.parse(job.configurationJson); return ` · ${configuration.architecture ?? "Architecture unavailable"} · ${configuration.epochs ?? "?"} configured epochs`; } catch { return ""; } })()}</p><p className="mt-1 text-muted">{job.engine?.epoch ? `Epoch ${job.engine.epoch}/${job.engine.epochs ?? "?"} · ` : ""}{job.engine?.elapsedSeconds ? `${Math.round(job.engine.elapsedSeconds)} s elapsed` : ""}{job.engine?.estimatedRemainingSeconds ? ` · ≈${Math.round(job.engine.estimatedRemainingSeconds)} s remaining` : ""}</p>{job.engine?.latestMetrics && <p className="mt-1">mAP50: {job.engine.latestMetrics["metrics/mAP50(B)"]?.toFixed(3) ?? "—"} · mAP50–95: {job.engine.latestMetrics["metrics/mAP50-95(B)"]?.toFixed(3) ?? "—"} · train box loss: {job.engine.latestMetrics["train/box_loss"]?.toFixed(3) ?? "—"}</p>}{job.error && <p className="text-red-600">{job.error}</p>}<div className="mt-2 flex gap-3">{["QUEUED", "RUNNING"].includes(job.state) && <ConfirmAction label="Cancel job" title={`Cancel ${job.displayName}?`} description="The current job will stop. Saved results and existing models remain available." onConfirm={async () => { const response = await fetch(`/api/jobs/${job.id}`, { method: "POST" }); if (!response.ok) throw new Error("Cancellation failed."); setMessage("Cancellation requested."); }}/>}{job.state === "COMPLETED" && <Link className="text-blue-600 underline" href={mode === "training" ? (job.resultModelId ? `/evaluation?modelId=${job.resultModelId}` : "/evaluation") : `/results/${job.id}`}>View results</Link>}</div></div>)}{!jobs.length && <EmptyState title="No jobs yet" description={mode === "training" ? "Choose a ready dataset and start a named training job." : "Choose a validated model and images to run analysis."}/>}</div></section>
  </div>;
}
