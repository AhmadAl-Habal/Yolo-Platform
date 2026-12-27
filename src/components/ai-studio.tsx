"use client";
import { useProjectScope, scopedHref, KnowledgeLink } from "./project-context";
import { I18nJobName, I18nText } from "@/components/language-provider";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { IdentifierConfigFields, type IdentifierConfig } from "@/components/identifier-config-fields";
import { uploadFormData } from "@/lib/upload";
import { formatUtcDate, modelDisplayName } from "@/lib/model-presentation";
import { ActionError } from "@/lib/action-error";
import { jobErrorMessageKey, jobFieldMessageKey } from "@/lib/job-validation-message";
import { ComputeDevice, useComputeDevice } from "@/components/compute-device";
import { inferenceDefaults } from "@/lib/inference-defaults";
import { predictionBlockKey, predictionSelectionKey } from "@/lib/model-prediction";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/components/language-provider";

type Project = { id: string; name: string };
type Dataset = { id: string; projectId: string; label: string };
type Model = { id: string; projectId: string; name: string; originalName?: string | null; architecture?: string | null; createdAt?: string; version: string; classes?: string[] };
type Image = { id: string; projectId: string; fileName: string };
type Job = { id: string; displayName: string; name?: string | null; resultModelId?: string | null; type: string; state: string; progress: number; createdAt: string; startedAt?: string | null; configurationJson: string; error?: string | null; errorCode?: string | null; artifactRefsJson?: string | null; engine?: { epoch?: number; epochs?: number; elapsedSeconds?: number; estimatedRemainingSeconds?: number; latestMetrics?: Record<string, number> } };

export function AiStudio({ mode, projects, datasets = [], models = [], initialImages = [], initialProjectId, initialModelId, initialSelected = [], historyStates }: { historyStates?: Record<string, string>; mode: "training" | "inference"; projects: Project[]; datasets?: Dataset[]; models?: Model[]; initialImages?: Image[]; initialProjectId?: string; initialModelId?: string; initialSelected?: string[] }) {
  const { t, locale } = useLanguage();
  const [projectId, setProjectId] = useState(initialProjectId && projects.some((project) => project.id === initialProjectId) ? initialProjectId : projects[0]?.id ?? "");
  const [datasetVersionId, setDatasetVersionId] = useState("");
  useProjectScope(projectId);
  const [modelId, setModelId] = useState(models.find(m => m.projectId === projectId && m.id === initialModelId)?.id ?? "");
  const [images, setImages] = useState(initialImages);
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadSelectionKey, setUploadSelectionKey] = useState(0);
  const hardware = useComputeDevice();
  const [ocrBlock, setOcrBlock] = useState<MessageKey | null>(modelId ? "ocrLoading" : null);

  const [jobs, setJobs] = useState<Job[]>([]);
  const router = useRouter();
  const historyRefresh = useRef("");
  // History is server-rendered. Refresh only when a live job is new or changes state.
  useEffect(() => {
    if (!historyStates) return;
    const changes = jobs.filter((job) => historyStates[job.id] !== job.state)
      .map((job) => `${job.id}:${job.state}`).join(",");
    if (changes && changes !== historyRefresh.current) router.refresh();
    historyRefresh.current = changes;
  }, [historyStates, jobs, router]);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const [message, setMessage] = useState<string | { key: MessageKey; detail?: string }>("");
  const [fieldCodes, setFieldCodes] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submitLocked = useRef(false);
  const uploadLocked = useRef(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStage, setUploadStage] = useState<"" | "uploading" | "processing" | "complete">("");
  const [uploadCounts, setUploadCounts] = useState({ added: 0, reused: 0, duplicates: 0, rejected: 0 });
  const [trainingName, setTrainingName] = useState("");
  const [architecture, setArchitecture] = useState("yolo11n");
  const [epochs, setEpochs] = useState(3);
  const [imgsz, setImgsz] = useState(640);
  const [batch, setBatch] = useState(8);
  const [workers, setWorkers] = useState(2);
  const { device, choose: setDevice } = hardware;
  const [amp, setAmp] = useState(true);
  const [patience, setPatience] = useState(15);
  const [seed, setSeed] = useState(42);

  const [identifierConfig, setIdentifierConfig] = useState<IdentifierConfig | null>(null);

  useEffect(() => { if (!projectId) return; let active = true; const refresh = () => fetch(`/api/jobs?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store" }).then((r) => r.json()).then((value) => { if (active && Array.isArray(value)) setJobs(value.filter((job: Job) => job.type === (mode === "training" ? "TRAINING" : "ANALYSIS"))); }).catch(() => {}); refresh(); const timer = setInterval(refresh, 4000); return () => { active = false; clearInterval(timer); }; }, [projectId, mode]);
  useEffect(() => { if (mode !== "inference" || !projectId) return; fetch(`/api/projects/${projectId}/catalog`).then((r) => r.json()).then((value) => { if (Array.isArray(value.images)) setImages((current) => [...new Map([...current.filter((image) => image.projectId === projectId), ...value.images].map((image) => [image.id, image])).values()]); }).catch(() => {}); }, [projectId, mode]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("duplicate");
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return;
    fetch(`/api/jobs/${id}`).then((response) => response.ok ? response.json() : null).then((job) => {
      if (!job || job.type !== (mode === "training" ? "TRAINING" : "ANALYSIS")) return;
      const config = JSON.parse(job.configurationJson);
      if (!projects.some((project) => project.id === job.projectId)) return;
      setProjectId(job.projectId);
      if (mode === "training") {
        setTrainingName(`${job.displayName} copy`.slice(0, 100)); setDatasetVersionId(config.datasetVersionId ?? "");
        setArchitecture(config.architecture ?? "yolo11n"); setEpochs(config.epochs ?? 3); setImgsz(config.imgsz ?? 640); setBatch(config.batch ?? 8); setWorkers(config.workers ?? 2); setDevice(config.device ?? "cuda"); setAmp(config.amp ?? true); setPatience(config.patience ?? 15); setSeed(config.seed ?? 42);
      } else { setIdentifierConfig(null); setOcrBlock(config.modelId ? "ocrLoading" : null); setModelId(config.modelId ?? ""); setSelected(Array.isArray(config.imageIds) ? config.imageIds : []); setDevice(config.device === "cpu" ? "cpu" : null); }
      setMessage({ key: "predictionCopiedSettings" });
    }).catch(() => {});
  }, [mode, projects, setDevice]);

  async function submit() {
    if ((mode === "inference" && predictionReason) || submitLocked.current || (mode === "inference" && submittedId && !jobs.some((job) => job.id === submittedId && ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(job.state)))) return;
    const selectionError = mode === "inference" ? predictionSelectionKey(selected.length, pendingFiles.length) : null;
    if (selectionError) { setMessage({ key: selectionError }); return; }
    submitLocked.current = true;
    setBusy(true); setMessage(""); setFieldErrors({}); setFieldCodes({});
    let imageIds = selected;
    if (mode === "inference" && pendingFiles.length) {
      try { imageIds = [...new Set([...selected, ...await uploadPending()])]; }
      catch { setMessage({ key: "predictionUploadError" }); submitLocked.current = false; setBusy(false); return; }
    }
    if (mode === "inference" && !imageIds.length) { setMessage({ key: "predictionNoAdded" }); submitLocked.current = false; setBusy(false); return; }
    const body = mode === "training" ? { projectId, type: "TRAINING", name: trainingName.trim(), datasetVersionId, configuration: { architecture, epochs, imgsz, batch, workers, device, amp, patience, seed } }
      : { projectId, type: "ANALYSIS", modelId, imageIds, configuration: { ...inferenceDefaults, device, identifierConfig: identifierConfig ?? undefined } };
    try { const response = await fetch("/api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const value = await response.json(); if (!response.ok) { setFieldErrors(value.fields ?? {}); setFieldCodes(value.fieldCodes ?? {}); } if (response.ok && mode === "inference") { setSubmittedId(value.id); setSelected([]); } setMessage(response.ok ? { key: "predictionSubmitted", detail: value.displayName } : { key: jobErrorMessageKey(value.code) ?? "predictionSubmitError" }); }
    catch { setMessage({ key: "predictionEngineError" }); }
    finally { submitLocked.current = false; setBusy(false); }
  }

  async function uploadPending(): Promise<string[]> {
    if (uploadLocked.current) throw new Error("An upload is already in progress.");
    uploadLocked.current = true;
    const form = new FormData(); form.set("kind", "images"); form.set("projectId", projectId); form.set("reuseExisting", "true");
    pendingFiles.forEach((file) => form.append("images", file));
    setUploadProgress(null); setUploadStage("uploading");
    try {
      const response = await uploadFormData(`/api/projects/${projectId}/catalog`, form, { onProgress: setUploadProgress, onUploaded: () => setUploadStage("processing") });
      const value = response.body as Image[] | { error?: string };
      if (!response.ok) throw new Error(!Array.isArray(value) ? value.error : "Upload failed");
      const added = Array.isArray(value) ? value : [];
      setImages((current) => [...added, ...current.filter((image) => !added.some((newImage) => newImage.id === image.id))]);
      setSelected((current) => [...new Set([...current, ...added.map((image) => image.id)])]);
      const duplicates = Number(response.headers.get("x-duplicate-count") ?? 0), reused = Number(response.headers.get("x-reused-count") ?? 0), rejected = Number(response.headers.get("x-rejected-count") ?? 0);
      setUploadCounts({ added: added.length - reused, reused, duplicates: Math.max(0, duplicates - reused), rejected }); setUploadStage("complete");
      setPendingFiles([]); setUploadSelectionKey((value) => value + 1);
      return added.map((image) => image.id);
    } finally { uploadLocked.current = false; }
  }

  const choices = datasets.filter((item) => item.projectId === projectId);
  const modelChoices = models.filter((item) => item.projectId === projectId);
  const imageChoices = images.filter((item) => item.projectId === projectId);
  const awaitingJob = !!submittedId && !jobs.some((job) => job.id === submittedId && ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(job.state));
  const predictionReason = predictionBlockKey({ projectId, modelId, existingCount: selected.length, newCount: pendingFiles.length, engine: hardware.state, busy, awaitingJob }) ?? ocrBlock;
  return <div className="space-y-6">
    <p className="text-sm text-muted">{t("aiEngine")}: <strong>{t(hardware.state === "checking" ? "checkingEngine" : hardware.state === "offline" ? "disconnected" : "connected")}{hardware.names && <> · <bdi>{hardware.names}</bdi></>}</strong></p>
    <div className="max-w-2xl space-y-4 rounded-xl border bg-card p-5">
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
      {mode === "training" && <label className="block text-sm"><I18nText message="batchUi134"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="text" maxLength={100} required value={trainingName} onChange={(event) => setTrainingName(event.target.value)} placeholder={t("trainingNameExample")}/></label>}
      <label className="block text-sm">{t("project")}<select className="mt-1 w-full rounded-md border bg-background p-2" value={projectId} onChange={(event) => { setProjectId(event.target.value); if (mode === "inference") window.history.replaceState(null, "", scopedHref("/analysis-jobs",event.target.value)); setJobs([]); setMessage(""); setUploadStage(""); setSelected([]); setDatasetVersionId(""); setModelId(""); setOcrBlock(null); setIdentifierConfig(null); setPendingFiles([]); setSubmittedId(null); }}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
      {mode === "training" ? <>
        <label className="block text-sm">{t("uiReadyDataset")} <InfoTooltip term="dataset"/><select className="mt-1 w-full rounded-md border bg-background p-2" value={datasetVersionId} onChange={(event) => setDatasetVersionId(event.target.value)}><option value=""><I18nText message="uiSelectDataset"/></option>{choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border bg-background p-3 text-xs text-muted"><span>{t("uiArchitecture")} <InfoTooltip term="yolo"/></span><span>{t("uiPretrainedWeights")} <InfoTooltip term="pretrained"/></span><span>{t("uiEpochs")} <InfoTooltip term="epochs"/></span><span>{t("uiImageSize")} <InfoTooltip term="imageSize"/></span><span>{t("uiBatch")} <InfoTooltip term="batch"/></span><span>{t("uiWorkers")} <InfoTooltip term="workers"/></span><span>{t("uiPatience")} <InfoTooltip term="patience"/></span><span>{t("uiSeed")} <InfoTooltip term="seed"/></span><span>AMP <InfoTooltip term="amp"/></span><span>{t("uiDevice")} <InfoTooltip term={device === "cuda" ? "cuda" : "cpu"}/></span></div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm"><I18nText message="uiArchitecture"/><select className="mt-1 w-full rounded-md border bg-background p-2" value={architecture} onChange={(event) => setArchitecture(event.target.value)}><option value="yolo11n">YOLO11n</option><option value="yolo11s">YOLO11s</option></select></label><label className="text-sm"><I18nText message="uiEpochs"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="1" max="500" value={epochs} onChange={(event) => setEpochs(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiImageSize"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="64" max="2048" step="32" value={imgsz} onChange={(event) => setImgsz(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiBatch"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="1" value={batch} onChange={(event) => setBatch(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiWorkers"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={workers} onChange={(event) => setWorkers(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiPatience"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={patience} onChange={(event) => setPatience(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiSeed"/><input className="mt-1 w-full rounded-md border bg-background p-2" type="number" min="0" value={seed} onChange={(event) => setSeed(Number(event.target.value))}/></label><label className="text-sm"><I18nText message="uiDevice"/><select className="mt-1 w-full rounded-md border bg-background p-2" value={device} onChange={(event) => setDevice(event.target.value === "cpu" ? "cpu" : "cuda")}><option value="cuda">CUDA</option><option value="cpu">CPU</option></select></label><label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={amp} onChange={(event) => setAmp(event.target.checked)}/><I18nText message="uiMixedPrecision"/></label></div>
      </> : <>
        <label className="block text-sm">{t("readyModel")}<select className="mt-1 w-full rounded-md border bg-background p-2" value={modelId} onChange={(event) => { setIdentifierConfig(null); setOcrBlock(event.target.value ? "ocrLoading" : null); setModelId(event.target.value); window.history.replaceState(null, "", scopedHref("/analysis-jobs",projectId,event.target.value)); }}><option value="">{t("selectModel")}</option>{modelChoices.map((model) => <option key={model.id} value={model.id}>{model.createdAt ? modelDisplayName({ name: model.originalName ?? null, architecture: model.architecture ?? null, createdAt: model.createdAt }, locale) : model.name} · {model.version}</option>)}</select></label>
        {projectId && <div className="flex flex-wrap gap-3 text-sm"><KnowledgeLink projectId={projectId} name={projects.find(p => p.id === projectId)?.name}/><Link className="underline" href={scopedHref("/quick-test",projectId,modelId)}>{t("quickTest")}</Link></div>}
        {modelId && <div className="rounded-lg border bg-background p-3 text-sm"><p className="font-medium">{t("readyInference")}</p><p className="mt-1 text-muted">{t("supportedClasses")}: <bdi>{modelChoices.find((model) => model.id === modelId)?.classes?.join(", ") || t("unavailable")}</bdi>. {t("outsideClasses")}</p></div>}
        <ComputeDevice hardware={hardware}/>
        <IdentifierConfigFields key={modelId} modelId={modelId} onChange={setIdentifierConfig} onBlock={setOcrBlock}/>
        <div className="space-y-2"><FileDropzone key={`${projectId}:${uploadSelectionKey}`} name="images" label={t("chooseImages")} hint={t("imageHint")} accept="image/png,image/jpeg,image/webp,image/bmp" multiple required={false} maxBytes={25 * 1024 * 1024} onSelectionChange={setPendingFiles}/><p className="text-xs text-muted">{formatCount(pendingFiles.length, locale)} {t("newImages")} · {formatCount(selected.length, locale)} {t("libraryImages")} {t("selectedUpload")}</p>{uploadStage && <div role="status" className="text-sm text-muted"><p>{t(uploadStage === "uploading" ? "predictionUploadImages" : uploadStage === "processing" ? "predictionProcessingImages" : "predictionUploadComplete")}{uploadStage === "complete" && `: ${formatCount(uploadCounts.added, locale)} ${t("predictionAdded")}${uploadCounts.reused ? `, ${formatCount(uploadCounts.reused, locale)} ${t("predictionReused")}` : ""}${uploadCounts.duplicates ? `, ${formatCount(uploadCounts.duplicates, locale)} ${t("predictionSkippedDuplicates")}` : ""}${uploadCounts.rejected ? `, ${formatCount(uploadCounts.rejected, locale)} ${t("predictionSkippedInvalid")}` : ""}`} {busy && uploadStage === "uploading" && uploadProgress !== null ? ` · ${uploadProgress}%` : ""}</p>{busy && uploadStage === "uploading" && uploadProgress !== null && <progress className="w-full" value={uploadProgress} max={100}/>}</div>}</div>
        <details className="rounded-lg border bg-background p-3"><summary className="cursor-pointer text-sm font-medium">{t("addExisting")} · {formatCount(selected.length, locale)} {t("selected")}</summary><p className="mt-2 text-xs text-muted">{t("libraryExplanation")}</p><div className="mt-2 max-h-56 space-y-1 overflow-y-auto">{imageChoices.length ? imageChoices.map((image) => <label key={image.id} className="flex min-w-0 items-center gap-2 rounded p-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"><input type="checkbox" checked={selected.includes(image.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, image.id] : current.filter((id) => id !== image.id))}/><span className="min-w-0 truncate">{image.fileName}</span></label>) : <p className="text-sm text-muted">{t("noLibrary")}</p>}</div></details>

      </>}
      </fieldset>
      <Button type="button" onClick={submit} disabled={mode === "inference" ? !!predictionReason : busy || !projectId || hardware.state !== "ready" || !datasetVersionId || !trainingName.trim()} aria-describedby={mode === "inference" && predictionReason ? "prediction-block-reason" : undefined}>{busy ? t("working") : mode === "training" ? t("uiStartTraining") : t("startPrediction")}</Button>
      {mode === "inference" && predictionReason && <p id="prediction-block-reason" role="status" className="text-sm text-muted">{t(predictionReason)}</p>}
      {Object.keys(fieldErrors).length > 0 && <div role="alert" className="text-xs text-red-600"><p>{t("predictionFieldErrors")}</p><details open><summary>{t("importTechnicalDetails")}</summary>{Object.entries(fieldErrors).map(([field, text]) => <p key={field} dir="auto">{jobFieldMessageKey(fieldCodes[field]) ? t(jobFieldMessageKey(fieldCodes[field])!) : text}</p>)}</details></div>}
      <details className="rounded-lg border bg-background p-3 text-xs text-muted"><summary className="cursor-pointer font-medium text-foreground">{t(mode === "training" ? "trainingConcepts" : "inferenceConcepts")}</summary><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">{mode === "training" ? <><span>{t("uiLearningRate")} <InfoTooltip term="learningRate"/></span><span>{t("uiOptimizer")} <InfoTooltip term="optimizer"/></span><span>{t("uiCheckpoint")} <InfoTooltip term="checkpoint"/></span><span>{t("uiOverfitting")} <InfoTooltip term="overfitting"/></span><span>{t("uiBoxLoss")} <InfoTooltip term="boxLoss"/></span><span>{t("uiClassificationLoss")} <InfoTooltip term="classificationLoss"/></span><span>{t("uiDFLLoss")} <InfoTooltip term="dflLoss"/></span></> : <><span>{t("uiInference")} <InfoTooltip term="inference"/></span><span>NMS <InfoTooltip term="nms"/></span><span>{t("uiBoundingBox")} <InfoTooltip term="boundingBox"/></span><span>{t("uiDetection")} <InfoTooltip term="detection"/></span></>}</div></details>
      {message && <div role="status" className="text-sm">{typeof message === "string" ? message : <><p>{t(message.key)} {message.key === "predictionSubmitted" && <bdi dir="auto">{message.detail}</bdi>}</p>{message.detail && message.key !== "predictionSubmitted" && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{message.detail}</p></details>}</>}</div>}
    </div>
    <section><h2 className="text-lg font-semibold">{t(mode === "training" ? "predictionTrainingJobs" : "predictionJobs")}</h2><div className="mt-3 space-y-3">{jobs.map((job) => <div id={`job-${job.id}`} key={job.id} className="rounded-lg border bg-card p-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><b><I18nJobName name={job.name ?? null} type={job.type} createdAt={job.createdAt}/></b><span className="flex items-center gap-2"><StatusBadge status={job.state}/>{(mode === "training" || job.state === "COMPLETED") && `${job.progress}%`}</span></div><p className="mt-1 text-xs text-muted">{mode === "training" ? `${t("predictionTrainingDate")}: ${job.startedAt ? formatUtcDate(job.startedAt, true, locale) : t("predictionNotStarted")}` : `${t("predictionCreated")}: ${formatUtcDate(job.createdAt, true, locale)}`}{mode === "training" && (() => { try { const configuration = JSON.parse(job.configurationJson); return ` · ${configuration.architecture ?? t("evaluationArchitectureUnavailable")} · ${configuration.epochs ?? t("unavailable")} ${t("predictionConfiguredEpochs")}`; } catch { return ""; } })()}</p><p className="mt-1 text-muted">{job.engine?.epoch ? `${t("predictionEpoch")} ${job.engine.epoch}/${job.engine.epochs ?? "?"} · ` : ""}{job.engine?.elapsedSeconds ? `${formatCount(Math.round(job.engine.elapsedSeconds), locale)} ${t("predictionSecondsElapsed")}` : ""}{job.engine?.estimatedRemainingSeconds ? ` · ≈${formatCount(Math.round(job.engine.estimatedRemainingSeconds), locale)} ${t("predictionSecondsRemaining")}` : ""}</p>{job.engine?.latestMetrics && <p className="mt-1">mAP50: {job.engine.latestMetrics["metrics/mAP50(B)"]?.toFixed(3) ?? "—"} · mAP50–95: {job.engine.latestMetrics["metrics/mAP50-95(B)"]?.toFixed(3) ?? "—"} · {t("predictionTrainBoxLoss")}: {job.engine.latestMetrics["train/box_loss"]?.toFixed(3) ?? "—"}</p>}{job.error && <div role="alert" className="text-red-600"><p>{t("predictionJobFailed")}</p><p>{t(jobErrorMessageKey(job.errorCode) ?? "engineUpstreamFailure")}</p></div>}<div className="mt-2 flex gap-3">{["QUEUED", "RUNNING"].includes(job.state) && <ConfirmAction label={t("predictionCancelJob")} title={`${t("predictionCancelJob")} ${job.displayName}?`} description={t("predictionCancelHelp")} onConfirm={async () => { const response = await fetch(`/api/jobs/${job.id}`, { method: "POST" }); if (!response.ok) { const body = await response.json().catch(() => ({})); throw new ActionError(jobErrorMessageKey(body.code) ?? "jobCancelFailed", typeof body.error === "string" ? body.error : ""); } setMessage({ key: "predictionCancelRequested" }); }}/>}{job.state === "COMPLETED" && <Link className="text-blue-600 underline" href={mode === "training" ? (job.resultModelId ? `/evaluation?modelId=${job.resultModelId}` : "/evaluation") : `/results/${job.id}`}><I18nText message="uiViewResults"/></Link>}</div></div>)}{!jobs.length && <EmptyState title={t("predictionNoJobs")} description={t(mode === "training" ? "predictionNoTrainingJobs" : "predictionNoAnalysisJobs")}/>}</div></section>
  </div>;
}
