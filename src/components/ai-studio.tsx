"use client";
import { StudioShortcut } from "./quick-test-link";
import { YoloExport } from "./yolo-export";
import { NavigationCard } from "./ui/navigation-card";
import { useProjectScope, KnowledgeLink } from "./project-context";
import { I18nJobName, I18nText } from "@/components/language-provider";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { StatusBadge } from "@/components/ui/status-badge";
import { QuickTestModel } from "./quick-test-model";
import { PredictionModes } from "./prediction-modes";
import { IdentifierConfigFields, type IdentifierConfig } from "@/components/identifier-config-fields";
import { uploadFormData } from "@/lib/upload";
import { formatUtcDate, modelDisplayName } from "@/lib/model-presentation";
import { ActionError } from "@/lib/action-error";
import { jobErrorMessageKey, jobFieldMessageKey } from "@/lib/job-validation-message";
import { ComputeDevice, useComputeDevice } from "@/components/compute-device";
import { inferenceDefaults } from "@/lib/inference-defaults";
import { predictionBlockKey } from "@/lib/model-prediction";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/components/language-provider";

type Project = { id: string; name: string };
type Model = { id: string; projectId: string; name: string; originalName?: string | null; architecture?: string | null; createdAt?: string; version: string; classes?: string[] };
type Image = { id: string; projectId: string; fileName: string };
type Job = { id: string; displayName: string; name?: string | null; resultModelId?: string | null; type: string; state: string; progress: number; createdAt: string; startedAt?: string | null; configurationJson: string; error?: string | null; errorCode?: string | null; artifactRefsJson?: string | null; engine?: { epoch?: number; epochs?: number; elapsedSeconds?: number; estimatedRemainingSeconds?: number; latestMetrics?: Record<string, number> } };

function jobImageCount(job: Job) {
  try { const ids = JSON.parse(job.configurationJson).imageIds; return Array.isArray(ids) ? ids.length : null; }
  catch { return null; }
}

function studioUrl(quick: boolean, projectId: string, modelId: string, keepSelection = true) {
  const url = new URL(window.location.href);
  url.searchParams.set("mode", quick ? "quick" : "job");
  url.searchParams.delete("duplicate");
  if (!keepSelection) url.searchParams.delete("imageIds");
  if (projectId) url.searchParams.set("projectId", projectId);
  if (modelId) url.searchParams.set("modelId", modelId);
  else url.searchParams.delete("modelId");
  return url.pathname + url.search;
}

export function AiStudio({ projects, models = [], initialImages = [], initialProjectId, initialModelId, initialSelected = [], initialQuick = false, duplicateId, historyStates, history }: {
  mode: "inference"; projects: Project[]; models?: Model[]; initialImages?: Image[];
  initialProjectId?: string; initialModelId?: string; initialSelected?: string[]; initialQuick?: boolean; duplicateId?: string;
  historyStates?: Record<string, string>; history?: React.ReactNode;
}) {
  const { t, locale } = useLanguage();
  const [projectId, setProjectId] = useState(initialProjectId && projects.some((project) => project.id === initialProjectId) ? initialProjectId : projects[0]?.id ?? "");
  const [quick, setQuick] = useState(initialQuick);
  const [visitedQuick, setVisitedQuick] = useState(initialQuick);
  const [quickWorking, setQuickWorking] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [pollFailed, setPollFailed] = useState(false);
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
  const { device, choose: setDevice } = hardware;
  const [identifierConfig, setIdentifierConfig] = useState<IdentifierConfig | null>(null);
  // Native history keeps file inputs, review state and the polling effects mounted.
  function switchMode(next: boolean) {
    if (quick === next) return;
    window.history.pushState(null, "", studioUrl(next, projectId, modelId));
    if (next) setVisitedQuick(true);
    setQuick(next);
  }
  useEffect(() => {
    function restore() {
      const url = new URL(window.location.href);
      const mode = url.searchParams.get("mode");
      const next = mode === "quick" || (mode !== "job" && url.pathname === "/quick-test");
      if (next) setVisitedQuick(true);
      setQuick(next);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch(`/api/jobs?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store", signal: controller.signal });
        const records = await response.json();
        if (!response.ok || !Array.isArray(records)) throw new Error();
        if (!controller.signal.aborted) {
          setJobs(records.filter((job: Job | null) => job?.type === "ANALYSIS"));
          setPollFailed(false);
        }
      } catch { if (!controller.signal.aborted) setPollFailed(true); }
      finally { pending = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 4000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [projectId, submittedId]);
  useEffect(() => {
    if (!projectId) return;
    let active = true;
    fetch(`/api/projects/${projectId}/catalog`).then(r => r.json()).then(value => {
      if (active && Array.isArray(value.images)) setImages(current =>
        [...new Map([...current.filter(image => image.projectId === projectId), ...value.images].map(image => [image.id, image])).values()]);
    }).catch(() => {});
    return () => { active = false; };
  }, [projectId]);
  const copied = useRef("");
  useEffect(() => {
    const id = duplicateId;
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return;
    if (copied.current === id) return;
    let active = true;
    fetch(`/api/jobs/${id}`).then((response) => response.ok ? response.json() : null).then((job) => {
      if (!active || job?.type !== "ANALYSIS") return;
      const config = JSON.parse(job.configurationJson);
      if (!projects.some((project) => project.id === job.projectId)) return;
      copied.current = id;
      const source = models.find(model => model.id === config.modelId && model.projectId === job.projectId);
      setProjectId(job.projectId);
      setModelId(source?.id ?? "");
      setOcrBlock(source ? "ocrLoading" : null);
      setSelected(Array.isArray(config.imageIds) ? config.imageIds : []);
      setDevice(config.device === "cpu" ? "cpu" : null);
      setMessage({ key: "predictionCopiedSettings" });
    }).catch(() => {});
    return () => { active = false; };
  }, [duplicateId, models, projects, setDevice]);

  async function submit() {
    if (quick || predictionReason || submitLocked.current) return;
    submitLocked.current = true;
    setBusy(true); setMessage(""); setFieldErrors({}); setFieldCodes({});
    let imageIds = selected;
    if (pendingFiles.length) {
      try { imageIds = [...new Set([...selected, ...await uploadPending()])]; }
      catch { setMessage({ key: "predictionUploadError" }); submitLocked.current = false; setBusy(false); return; }
    }
    if (!imageIds.length) { setMessage({ key: "predictionNoAdded" }); submitLocked.current = false; setBusy(false); return; }
    const body = { projectId, type: "ANALYSIS", modelId, imageIds, configuration: { ...inferenceDefaults, device, identifierConfig: identifierConfig ?? undefined } };
    try { const response = await fetch("/api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const value = await response.json(); if (!response.ok) { setFieldErrors(value.fields ?? {}); setFieldCodes(value.fieldCodes ?? {}); } if (response.ok) { setSubmittedId(value.id); setSelected([]); } setMessage(response.ok ? { key: "predictionSubmitted", detail: value.displayName } : { key: jobErrorMessageKey(value.code) ?? "predictionSubmitError" }); }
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

  const modelChoices = models.filter((item) => item.projectId === projectId);
  const imageChoices = images.filter((item) => item.projectId === projectId);
  const awaitingJob = !!submittedId && !jobs.some((job) => job.id === submittedId && ["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(job.state));
  const visibleJobs = history ? jobs.filter(job => job.id === submittedId || ["QUEUED", "RUNNING"].includes(job.state)) : jobs;
  const model = modelChoices.find(item => item.id === modelId);
  const predictionReason = quickWorking ? "quickInProgress" : modelId && !model ? "reasonModel" : predictionBlockKey({
    projectId, modelId, existingCount: selected.length, newCount: pendingFiles.length, engine: hardware.state, busy, awaitingJob
  }) ?? ocrBlock;
  const project = projects.find(item => item.id === projectId);
  function openFromHistory(project: string, model: string) {
    if (busy || awaitingJob || quickWorking) {
      setMessage({key:quickWorking ? "quickInProgress" : busy ? "reasonBusy" : "reasonAwaiting"});
      document.getElementById("prediction-block-reason")?.scrollIntoView({block:"center"});
      return;
    }
    if (!models.some(m => m.projectId === project && m.id === model)) return;
    const same = project === projectId;
    if (!same && !changeProject(project)) return;
    if (modelId !== model) {
      setIdentifierConfig(null);
      setOcrBlock("ocrLoading");
      setModelId(model);
    }
    window.history.pushState(null, "", studioUrl(true,project,model,same));
    setVisitedQuick(true);
    setQuick(true);
    document.querySelector<HTMLButtonElement>('button[aria-controls="quick-panel"]')?.focus();
  }
  function changeProject(id: string) {
    if (selected.length && !window.confirm(t("clearLibrarySelection"))) return;
    setProjectId(id);
    setJobs([]); setMessage(""); setUploadStage(""); setSelected([]); setModelId("");
    setOcrBlock(null); setIdentifierConfig(null); setSubmittedId(null); setFieldErrors({});
    window.history.replaceState(null, "", studioUrl(quick, id, "", false));
    return true;
  }
  return <div className="min-w-0 space-y-4">
    <PredictionModes quick={quick} change={switchMode} batchCount={pendingFiles.length + selected.length} reviewing={reviewing}/>
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="text-sm text-muted">{t("aiEngine")}: <strong>{t(hardware.state === "checking" ? "checkingEngine" : hardware.state === "offline" ? "disconnected" : "connected")}{hardware.names && <> · <bdi>{hardware.names}</bdi></>}</strong></p>
        {project && <KnowledgeLink projectId={projectId} name={project.name}/>}
      </div>
      <fieldset className="min-w-0 space-y-3" disabled={busy || awaitingJob || quickWorking}>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)]">
          <label className="block min-w-0 text-sm font-medium">{t("project")}
            <select className="mt-1 w-full rounded-md border bg-background p-2" value={projectId} onChange={event => changeProject(event.target.value)}>
              {projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        <label className="block min-w-0 text-sm font-medium">{t("readyModel")}<select className="mt-1 w-full rounded-md border bg-background p-2" value={modelId} onChange={(event) => { setIdentifierConfig(null); setOcrBlock(event.target.value ? "ocrLoading" : null); setModelId(event.target.value); window.history.replaceState(null, "", studioUrl(quick,projectId,event.target.value)); }}><option value="">{t("selectModel")}</option>{modelChoices.map((model) => <option key={model.id} value={model.id}>{model.createdAt ? modelDisplayName({ name: model.originalName ?? null, architecture: model.architecture ?? null, createdAt: model.createdAt }, locale) : model.name} · {model.version}</option>)}</select></label>
          <ComputeDevice hardware={hardware}/>
        </div>
        {model ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          <span className="font-medium text-emerald-700 dark:text-emerald-300">{t("readyInference")}</span>
          <span>{t("supportedClasses")} · <bdi>{model.classes?.join(", ") || t("unavailable")}</bdi></span>
          <span className="text-xs text-muted">{t("outsideClasses")}</span>
        </div> : !modelChoices.length && <p className="text-sm text-muted">{t(projectId ? "routeNoReadyModel" : "reasonProject")}{" "}
          <Link className="font-medium text-blue-700 underline dark:text-blue-300" href={projectId ? "/models?projectId=" + encodeURIComponent(projectId) : "/projects"}>{t(projectId ? "uiOpenModelRegistry" : "projects")}</Link>
        </p>}
        <IdentifierConfigFields key={modelId} modelId={modelId} onChange={setIdentifierConfig} onBlock={setOcrBlock}/>
      </fieldset>
    </section>
    <div id="quick-panel" hidden={!quick}>
      {visitedQuick && <QuickTestModel enabled={quick && !busy && !awaitingJob} modelId={model?.id ?? ""}
        modelLabel={[project?.name, model?.name, device.toUpperCase()].join(" · ")}
        hardware={hardware} identifierConfig={identifierConfig} ocrBlock={ocrBlock}
        onWorking={setQuickWorking} onReview={setReviewing} onSaved={() => router.refresh()}/>}
    </div>
    <div id="job-panel" hidden={quick}>
      <div className="space-y-5">
      <div className="space-y-4 rounded-xl border bg-card p-4">
        <fieldset className="min-w-0 space-y-4" disabled={busy || awaitingJob}>
        <div className="space-y-2"><FileDropzone key={uploadSelectionKey} name="images" label={t("chooseImages")} hint={t("imageHint")} accept="image/png,image/jpeg,image/webp,image/bmp" multiple required={false} maxBytes={25 * 1024 * 1024} onSelectionChange={files => { setPendingFiles(files); setUploadStage(""); }}/><p className="text-xs text-muted">{formatCount(pendingFiles.length, locale)} {t("newImages")} · {formatCount(selected.length, locale)} {t("libraryImages")} {t("selectedUpload")}</p>{uploadStage && <div role="status" className="text-sm text-muted"><p>{t(uploadStage === "uploading" ? "predictionUploadImages" : uploadStage === "processing" ? "predictionProcessingImages" : "predictionUploadComplete")}{uploadStage === "complete" && `: ${formatCount(uploadCounts.added, locale)} ${t("predictionAdded")}${uploadCounts.reused ? `, ${formatCount(uploadCounts.reused, locale)} ${t("predictionReused")}` : ""}${uploadCounts.duplicates ? `, ${formatCount(uploadCounts.duplicates, locale)} ${t("predictionSkippedDuplicates")}` : ""}${uploadCounts.rejected ? `, ${formatCount(uploadCounts.rejected, locale)} ${t("predictionSkippedInvalid")}` : ""}`} {busy && uploadStage === "uploading" && uploadProgress !== null ? ` · ${uploadProgress}%` : ""}</p>{busy && uploadStage === "uploading" && uploadProgress !== null && <progress className="w-full" value={uploadProgress} max={100}/>}</div>}</div>
        <details className="rounded-lg border bg-background p-3"><summary className="cursor-pointer text-sm font-medium">{t("addExisting")} · {formatCount(selected.length, locale)} {t("selected")}</summary><p className="mt-2 text-xs text-muted">{t("libraryExplanation")}</p><div className="mt-2 max-h-56 space-y-1 overflow-y-auto">{imageChoices.length ? imageChoices.map((image) => <label key={image.id} className="flex min-w-0 items-center gap-2 rounded p-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"><input type="checkbox" checked={selected.includes(image.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, image.id] : current.filter((id) => id !== image.id))}/><span className="min-w-0 truncate">{image.fileName}</span></label>) : <p className="text-sm text-muted">{t("noLibrary")}</p>}</div></details>
        </fieldset>
        <Button type="button" onClick={submit} disabled={!!predictionReason} aria-describedby={predictionReason ? "prediction-block-reason" : undefined}>{t(busy ? "working" : "startPrediction")}</Button>
      {predictionReason && <p id="prediction-block-reason" role="status" className="text-sm text-muted">{t(predictionReason)}</p>}
      {Object.keys(fieldErrors).length > 0 && <div role="alert" className="text-xs text-red-600"><p>{t("predictionFieldErrors")}</p><details open><summary>{t("importTechnicalDetails")}</summary>{Object.entries(fieldErrors).map(([field, text]) => <p key={field} dir="auto">{jobFieldMessageKey(fieldCodes[field]) ? t(jobFieldMessageKey(fieldCodes[field])!) : text}</p>)}</details></div>}
        <details className="text-xs text-muted"><summary className="cursor-pointer font-medium">{t("inferenceConcepts")}</summary>
          <div className="mt-3 flex flex-wrap gap-4"><span>{t("uiInference")} <InfoTooltip term="inference"/></span><span>NMS <InfoTooltip term="nms"/></span><span>{t("uiBoundingBox")} <InfoTooltip term="boundingBox"/></span><span>{t("uiDetection")} <InfoTooltip term="detection"/></span></div>
        </details>
      {message && <div role="status" className="text-sm">{typeof message === "string" ? message : <><p>{t(message.key)} {message.key === "predictionSubmitted" && <bdi dir="auto">{message.detail}</bdi>}</p>{message.detail && message.key !== "predictionSubmitted" && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{message.detail}</p></details>}</>}</div>}
      </div>
      {pollFailed && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{t("jobPollProblem")}</p>}
      {visibleJobs.map(job => <NavigationCard enabled={job.state === "COMPLETED"} key={job.id} className="space-y-2 rounded-xl border bg-card p-4 text-sm" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b><I18nJobName name={job.name ?? null} type={job.type} createdAt={job.createdAt}/></b>
          <StatusBadge status={job.state}/>
        </div>
        <p className="text-xs text-muted">{t("predictionCreated")} · {formatUtcDate(job.createdAt, true, locale)}</p>
        {["RUNNING", "QUEUED"].includes(job.state) && <progress aria-label={t("historyProgress")} className="h-2 w-full"/>}
        {job.engine?.elapsedSeconds != null && <p>{formatCount(Math.round(job.engine.elapsedSeconds), locale)} {t("predictionSecondsElapsed")}</p>}
        {job.error && <p role="alert" className="text-red-700 dark:text-red-300">{t(jobErrorMessageKey(job.errorCode) ?? "engineUpstreamFailure")}</p>}
        {["QUEUED", "RUNNING"].includes(job.state) && <ConfirmAction label={t("predictionCancelJob")} title={`${t("predictionCancelJob")} ${job.displayName}?`} description={t("predictionCancelHelp")} onConfirm={async () => { const response = await fetch(`/api/jobs/${job.id}`, { method: "POST" }); if (!response.ok) { const body = await response.json().catch(() => ({})); throw new ActionError(jobErrorMessageKey(body.code) ?? "jobCancelFailed", typeof body.error === "string" ? body.error : ""); } setMessage({ key: "predictionCancelRequested" }); }}/>}
        {job.state === "COMPLETED" && <div className="flex flex-wrap items-center gap-3"><Link className="inline-block rounded-md bg-blue-600 px-3 py-2 font-medium text-white" data-card-primary href={`/results/${job.id}`}><I18nText message="uiViewResults"/></Link><YoloExport jobId={job.id} count={jobImageCount(job)}/></div>}
      </NavigationCard>)}
      {history && <><hr className="section-divider"/><StudioShortcut.Provider value={openFromHistory}>{history}</StudioShortcut.Provider></>}
      </div>
    </div>
  </div>;
}
