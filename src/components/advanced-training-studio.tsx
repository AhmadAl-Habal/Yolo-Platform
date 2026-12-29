"use client";
import { QuickTestLink } from "@/components/quick-test-link";

import { I18nText, useLanguage } from "@/components/language-provider";
import { initial, presets, recommendedPreset, presetSettings, type Config } from "@/lib/training-presets";
import { ComputeDevice, useComputeDevice } from "@/components/compute-device";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { preflightMessage } from "@/lib/training-preflight-copy";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { Tooltip } from "@/components/ui/tooltip";

type Project = { id: string; name: string };
type Dataset = { id: string; projectId: string; label: string };
type SourceModel = { ready?: boolean; id: string; projectId: string; name: string; architecture: string | null; origin: string };
type ResumeJob = { id: string; projectId: string; name: string | null; architecture: string; epochs: number; datasetVersionId: string; device: string; settings: Partial<Config> };
type BaseModel = { id: string; name: string; variant: string; usage: string; parametersMillions: number; cocoMap5095: number;
  flopsBillions: number; bytes: number; localBytes?: number; referenceResolution: number; benchmarkDataset: string;
  pretrainedDataset: string; benchmarkSource: string; sourceUrl: string; release: string; licenseUrl: string;
  engineSupported: boolean; state: string; sha256?: string; source?: string; progress?: number; downloadedBytes?: number; error?: string; note?: string };
type Preflight = { ready: boolean; errors: string[]; warnings: string[]; errorCodes?: string[]; warningCodes?: string[]; dataset: { names: string[]; imageCounts: Record<string, number>;
  annotationCounts: Record<string, number>; normalizedYamlAvailable: boolean }; hardware: { device: string; freeBytes: number } };

const presetKeys: Record<string, MessageKey> = { "Quick Smoke Test": "trainingPresetSmoke", "Balanced Training": "trainingPresetBalanced", "Extended Training": "trainingPresetExtended", "Low Memory": "trainingPresetLowMemory", "CPU-Compatible": "trainingPresetCpu" };
const baseUsageKeys: Record<string, MessageKey> = { yolo11n: "baseNanoUsage", yolo11s: "baseSmallUsage", yolo11m: "baseMediumUsage", yolo11l: "baseLargeUsage", yolo11x: "baseExtraUsage" };
const descriptions: Record<string, MessageKey> = {
  "Quick Smoke Test": "presetSmokeNote", "Balanced Training": "presetBalancedNote", "Extended Training": "presetExtendedNote",
  "Low Memory": "presetMemoryNote", "CPU-Compatible": "presetCpuNote",
};
const architectures = ["yolo11n", "yolo11s", "yolo11m", "yolo11l", "yolo11x"];
const sizeNames: Record<string, string> = { yolo11n: "Nano", yolo11s: "Small", yolo11m: "Medium", yolo11l: "Large", yolo11x: "Extra Large" };
const fieldClass = "mt-1 w-full rounded-md border bg-background p-2 text-sm";
const formatBytes = (value: number) => value >= 1024 * 1024 ? `${(value / (1024 * 1024)).toFixed(1)} MiB` : `${(value / 1024).toFixed(0)} KiB`;
function Help({ label, content }: { label: string; content: string }) { const { locale } = useLanguage(); return <Tooltip label={`${locale === "ar" ? "حول" : "About"} ${label}`} content={content} className="ms-1 h-5 w-5 text-muted"><Info size={14}/></Tooltip>; }

type Copy = { projectId: string; name: string; settings: Partial<Config> & { datasetVersionId: string; sourceModelId?: string; resumeJobId?: string } };

export function AdvancedTrainingStudio({ projects, datasets, models, interrupted, initialProjectId, initialDatasetVersionId, fromModelId, resumeId, duplicateId, copy }: {
  projects: Project[]; datasets: Dataset[]; models: SourceModel[]; interrupted: ResumeJob[];
  initialProjectId?: string; initialDatasetVersionId?: string; fromModelId?: string; resumeId?: string; duplicateId?: string; copy?: Copy;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const source = models.find(item => item.id === fromModelId && architectures.includes(item.architecture ?? ""));
  const resume = interrupted.find(job => job.id === (resumeId ?? (copy?.settings.init_mode === "resume" ? copy.settings.resumeJobId : undefined)));
  const saved = resume?.settings ?? copy?.settings;
  const sourceModelId = source?.id ?? copy?.settings.sourceModelId;
  const originalProject = resume?.projectId ?? source?.projectId ?? copy?.projectId;
  const [projectId, setProjectId] = useState(originalProject ?? initialProjectId ?? projects.find(p => datasets.some(d => d.projectId === p.id))?.id ?? projects[0]?.id ?? "");
  const choices = datasets.filter(item => item.projectId === projectId);
  const [datasetVersionId, setDatasetVersionId] = useState(resume?.datasetVersionId ?? copy?.settings.datasetVersionId ?? initialDatasetVersionId ?? choices[0]?.id ?? "");
  const [name, setName] = useState((source ? source.name + " · " + t("uiFineTuneThisModel") : resume ? (resume.name ?? "") + " · " + t("uiResumeInterruptedRun") : copy ? copy.name + " · " + t("presetPrevious") : "").slice(0, 100));
  const [choice, setPreset] = useState<string | null>(saved ? "" : null);
  const [config, setConfig] = useState<Config>(() => {
    const fields = saved ? Object.fromEntries(Object.entries(saved).filter(([key]) => Object.hasOwn(initial, key))) : {};
    return { ...initial, ...fields, ...(source ? { init_mode: "custom", architecture: source.architecture! } : resume ? { init_mode: "resume" } : {}) };
  });
  const hardware = useComputeDevice(saved?.device === "cpu" ? "cpu" : null);
  const preset = choice ?? recommendedPreset(hardware.memoryBytes);
  // Hardware may arrive after the first render. Never rewrite a copied or resumed configuration.
  const effective = preset ? { ...presetSettings(preset, config, hardware.memoryBytes), epochs: config.epochs } : config;
  const configuration = { ...effective, device: hardware.device, amp: resume ? config.amp : effective.amp && hardware.device === "cuda" };
  const payload = { projectId, datasetVersionId, sourceModelId: config.init_mode === "custom" ? sourceModelId : undefined, resumeJobId: resume?.id, configuration };
  const payloadKey = JSON.stringify(payload);
  const formKey = JSON.stringify({ ...payload, name });
  const catalogRef = useRef<HTMLDetailsElement>(null);
  const requestId = useRef(0);
  const [actionId, setActionId] = useState("");
  const [actionError, setActionError] = useState<{ id: string; key: MessageKey } | null>(null);
  const [reload, setReload] = useState(0);
  function showWeights() {
    const details = catalogRef.current;
    if (!details) return;
    details.open = true;
    const card = document.getElementById("weights-" + config.architecture);
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const locked = useRef(false);
  const [phase, setPhase] = useState<"trainingChecking" | "studioCreating" | "studioStarted" | null>(null);
  const busy = phase !== null;
  const [catalog, setCatalog] = useState<BaseModel[]>([]), [catalogError, setCatalogError] = useState<{ code?: string; detail: string } | null>(null);
  const hasActiveDownload = catalog.some((item) => ["downloading", "cancelling"].includes(item.state));
  const [preflight, setPreflight] = useState<Preflight | null>(null), [verifiedKey, setVerifiedKey] = useState("");
  const [message, setMessage] = useState<string | { key: MessageKey; value?: string; detail?: string; formKey?: string }>("");
  useEffect(() => {
    if (actionId) return;
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      const current = ++requestId.current;
      try {
        const response = await fetch("/api/base-models", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted || current !== requestId.current) return;
        if (!response.ok || !Array.isArray(data.models)) setCatalogError({ code: data.code, detail: "" });
        else { setCatalog(data.models); setCatalogError(null); }
      } catch {
        if (!controller.signal.aborted && current === requestId.current) setCatalogError({ detail: "" });
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, hasActiveDownload ? 3000 : 30000);
      }
    }
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [hasActiveDownload, actionId, reload]);

  async function modelAction(id: string, action: "install" | "cancel" | "remove") {
    if (actionId || busy) return;
    ++requestId.current;
    setActionId(id); setActionError(null);
    if (config.init_mode === "pretrained" && config.architecture === id) {
      setMessage(""); setPreflight(null);
    }
    try {
      const response = await fetch(`/api/base-models/${id}`, { method: action === "remove" ? "DELETE" : "POST",
        headers: { "content-type": "application/json" }, body: action === "remove" ? undefined : JSON.stringify({ action }) });
      const value = await response.json();
      if (!response.ok) { setActionError({ id, key: jobErrorMessageKey(value.code) ?? "trainingModelActionFailed" }); return; }
      setCatalog(current => current.map(item => item.id === id ? { ...item, error: undefined, ...value } : item));
      setReload(n => n + 1);
    } catch { setActionError({ id, key: "trainingModelActionFailed" }); }
    finally { setActionId(""); }
  }
  function applyPreset(value: string) {
    setPreset(value);
    hardware.choose(presets[value].device === "cpu" ? "cpu" : null);
    setConfig(current => presetSettings(value, current));
  }
  const invalidContext = (fromModelId && !source) || (resumeId && !resume) || (duplicateId && !copy)
    || (originalProject && !projects.some(item => item.id === originalProject))
    || [fromModelId, resumeId, duplicateId].filter(Boolean).length > 1
    || (config.init_mode === "custom" && !models.some(item => item.id === sourceModelId && item.projectId === projectId))
    || (config.init_mode === "resume" && (!resume || !choices.some(item => item.id === datasetVersionId)));
  const selectedBase = catalog.find(item => item.id === config.architecture);
  const official = config.init_mode === "pretrained" && !fromModelId && !resumeId;
  const needsWeights = official && selectedBase && selectedBase.state !== "installed";
  const downloading = selectedBase && ["downloading", "cancelling"].includes(selectedBase.state);
  const previousWeights = useRef<{ id: string; state: string } | null>(null);

  // Recheck readiness only after an actual installation transition. Never enqueue from a poll.
  const weightId = official ? selectedBase?.id : undefined;
  const weightState = official ? selectedBase?.state : undefined;
  useEffect(() => {
    const previous = previousWeights.current;
    previousWeights.current = weightId && weightState ? { id: weightId, state: weightState } : null;
    if (!weightId || previous?.id !== weightId || previous.state === "installed" || weightState !== "installed"
      || busy || invalidContext || !datasetVersionId || !projectId) return;
    const controller = new AbortController();
    async function recheck() {
      try {
        const response = await fetch("/api/training/preflight", { method: "POST", headers: { "content-type": "application/json" },
          body: payloadKey, signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted || locked.current) return;
        setVerifiedKey(formKey);
        if (response.ok) { setPreflight(data); setMessage(""); }
        else setMessage({ formKey, key: jobErrorMessageKey(data.code) ?? "trainingPreflightFailed" });
      } catch {
        if (!controller.signal.aborted && !locked.current) setMessage({ formKey, key: "trainingPreflightFailed" });
      }
    }
    void recheck();
    return () => controller.abort();
  }, [busy, datasetVersionId, formKey, invalidContext, payloadKey, projectId, weightId, weightState]);

  const blocked = invalidContext ? "studioRestore" : hardware.state === "checking" ? "checkingEngine"
    : resume && resume.device !== hardware.device ? "studioResumeDevice"
    : hardware.state === "offline" ? "reasonOffline" : !projectId ? "reasonProject"
    : !choices.some(item => item.id === datasetVersionId) ? "needReadyVersion" : !name.trim() ? "needTrainingName"
    : needsWeights ? "architectureRequired" : official && actionId === config.architecture ? "trainingChecking"
    : !Number.isInteger(config.epochs) || config.epochs < 1 || config.epochs > 500 ? "studioEpochRange" : null;
  async function start() {
    if (locked.current || busy || blocked) return;
    locked.current = true;
    setPhase("trainingChecking"); setMessage(""); setPreflight(null); setVerifiedKey(formKey);
    let creating = false, created = false;
    const headers = { "content-type": "application/json" };
    try {
      const response = await fetch("/api/training/preflight", { method: "POST", headers, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) { setMessage({ formKey, key: result.code === "VALIDATION_ERROR" ? "trainingFieldsInvalid" : jobErrorMessageKey(result.code) ?? "trainingPreflightFailed" }); return; }
      setPreflight(result);
      if (result.ready !== true || result.errors.length) return;
      creating = true; setPhase("studioCreating");
      const submitted = await fetch("/api/jobs", { method: "POST", headers, body: JSON.stringify({ ...payload, name: name.trim(), type: "TRAINING" }) });
      const job = await submitted.json();
      if (!submitted.ok || !job.id) {
        if (job.preflight) setPreflight(job.preflight);
        setMessage({ formKey, key: job.code === "VALIDATION_ERROR" ? "trainingFieldsInvalid" : jobErrorMessageKey(job.code) ?? "trainingStartFailed" });
        return;
      }
      created = true; setPhase("studioStarted");
      router.push(`/training-jobs/${job.id}`);
    } catch { setMessage({ formKey, key: creating ? "trainingStartFailed" : "trainingPreflightFailed" }); }
    finally { if (!created) { locked.current = false; setPhase(null); } }
  }
  return <div className="space-y-6">
    <section className="rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold">{t("uiNewTrainingExperiment")}</h2>
      <p className="mt-1 text-sm text-muted">{t("studioCheck")}</p>
      <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
        <label className="min-w-0 text-sm">{t("uiProject")}
          <select className={fieldClass} required disabled={!!originalProject} value={projectId} onChange={event => {
            const id = event.target.value; setProjectId(id); setDatasetVersionId(datasets.find(item => item.projectId === id)?.id ?? "");
          }}>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </label>
        <label className="min-w-0 text-sm">{t("uiReadyDataset")}
          <select className={fieldClass} required disabled={!!resume} value={choices.some(d => d.id === datasetVersionId) ? datasetVersionId : ""} onChange={event => setDatasetVersionId(event.target.value)}>
            <option value="">{t("uiSelectADatasetVersion")}</option>{choices.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-sm"><I18nText message="uiTrainingJobName"/><input dir="auto" className={fieldClass} maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} placeholder={t("accessEGForkliftBaseline50Epochs")}/></label>
        <div className="min-w-0 text-sm">
          <label htmlFor="training-architecture">{t("uiArchitecture")}</label>
          <select id="training-architecture" className={fieldClass} dir="ltr" disabled={!!resume || config.init_mode === "custom"}
            aria-describedby={official ? "weights-state" : undefined} value={config.architecture}
            onChange={event => setConfig({ ...config, architecture: event.target.value })}>
            {architectures.map(id => <option key={id} value={id}>{id.toUpperCase()} — {sizeNames[id]}</option>)}
          </select>
          {official && <div className="mt-2 space-y-1 text-xs">
            <p id="weights-state" role="status" className={needsWeights ? "text-amber-800 dark:text-amber-300" : "text-muted"}>
              <bdi>{config.architecture.toUpperCase()}</bdi> · {needsWeights ? t("architectureRequired") : selectedBase ? t("trainingWeightsInstalled") : t("weightsUnknown")}
              {selectedBase?.state === "failed" && <> · {t("trainingDownloadFailed")}</>}
              {downloading && <> · {t(selectedBase.state === "cancelling" ? "uiCancelling" : "weightsDownloading")} {selectedBase.progress != null && <bdi>{selectedBase.progress}%</bdi>}</>}
            </p>
            {needsWeights && <button type="button" className="cursor-pointer py-1 font-semibold text-blue-700 underline underline-offset-2 dark:text-blue-300"
              aria-controls="base-models" aria-describedby="weights-state" onClick={showWeights}>{t(downloading ? "viewInstallation" : "trainingInstall")}</button>}
            {catalogError && <button type="button" className="block cursor-pointer underline" onClick={() => setReload(n => n + 1)}>{t("trainingRegistryFailed")} · {t("reviewRetry")}</button>}
          </div>}
        </div>
        {!resume && <label className="text-sm">{t("uiPreset")}
          <select className={fieldClass} value={preset} onChange={event => applyPreset(event.target.value)}>
            {!preset && <option value="" disabled>{t("presetPrevious")}</option>}
            {Object.keys(presets).map(key => <option key={key} value={key}>{t(presetKeys[key])}</option>)}
          </select>
          {preset && <span className="mt-1 block text-xs text-muted">{t(descriptions[preset])}
            {hardware.memoryBytes && (preset === "Low Memory" || preset === "Quick Smoke Test") && <bdi> · {configuration.imgsz} × {configuration.imgsz} · {t("uiBatch")} {configuration.batch}</bdi>}</span>}
        </label>}
        <div className="text-sm"><label htmlFor="training-epochs">{t("uiEpochs")}</label><Help label={t("uiEpochs")} content={t("scienceEpoch")}/>
          <input id="training-epochs" className={fieldClass} type="number" min={1} max={500} required disabled={!!resume} value={config.epochs || ""} onChange={event => setConfig({ ...config, epochs: Number(event.target.value) })}/>
        </div>
        <ComputeDevice hardware={hardware} disabled={!!resume}/>
      </fieldset>
      {resume && <p className="mt-3 text-sm">{t("uiResumeInterruptedRun")} · <bdi>{resume.name}</bdi></p>}
      {config.init_mode === "custom" && <p className="mt-3 text-sm">{t("fineTuneExplanation")} {t("uiSourceModel")} · <bdi>{models.find(item => item.id === sourceModelId)?.name}</bdi> {sourceModelId && models.some(model=>model.id===sourceModelId && model.projectId===projectId && model.ready) && <QuickTestLink modelId={sourceModelId} projectId={projectId}/>}</p>}
      {config.init_mode === "scratch" && <p className="mt-3 rounded-lg border bg-background p-3 text-sm">{t("trainingScratchHelp")}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" aria-describedby={blocked ? "training-blocked" : undefined} disabled={busy || !!blocked} onClick={start}>{t(phase ?? "uiStartTraining")}</Button>
        <span id="training-blocked" role="status" className={phase ? "sr-only" : "text-sm text-muted"}>{phase ? t(phase) : blocked && t(blocked)}</span>
        {blocked === "needReadyVersion" && !choices.length && <Link className="text-sm font-medium text-accent underline" href={`/datasets?projectId=${encodeURIComponent(projectId)}`}>{t("overviewImport")}</Link>}
        {blocked === "reasonProject" && <Link className="text-sm font-medium text-accent underline" href="/projects">{t("needProjectFirst")}</Link>}
      </div>
      {!needsWeights && preflight && verifiedKey === formKey && <div className="mt-4 rounded-lg border bg-background p-4 text-sm"><p className={preflight.ready ? "font-semibold text-emerald-700 dark:text-emerald-300" : "font-semibold text-red-600"}>{t(preflight.ready ? "trainingPreflightReady" : "trainingPreflightBlocked")}</p><p className="mt-1 text-muted">{t("datasetSplitTrain")} {preflight.dataset.imageCounts.train == null ? "—" : formatCount(preflight.dataset.imageCounts.train, locale)} · {t("datasetSplitValidation")} {preflight.dataset.imageCounts.val == null ? "—" : formatCount(preflight.dataset.imageCounts.val, locale)} · {t("datasetSplitTest")} {preflight.dataset.imageCounts.test == null ? t("unavailable") : formatCount(preflight.dataset.imageCounts.test, locale)} · {formatCount(preflight.dataset.names.length, locale)} {t("labelClasses")} · {t("trainingNormalizedYaml")} {t(preflight.dataset.normalizedYamlAvailable ? "trainingAvailable" : "trainingMissing")}</p>{preflight.errors.length > 0 && <details open className="mt-2 text-red-600"><summary>{t("trainingErrors")} ({formatCount(preflight.errors.length, locale)})</summary>{preflight.errors.map((error, index) => <p key={`${index}:${error}`} dir="auto">{preflightMessage(locale, preflight.errorCodes?.[index], error)}</p>)}</details>}{preflight.warnings.length > 0 && <details open className="mt-2 text-amber-700 dark:text-amber-300"><summary>{t("trainingWarnings")} ({formatCount(preflight.warnings.length, locale)})</summary>{preflight.warnings.map((warning, index) => <p key={`${index}:${warning}`} dir="auto">{preflightMessage(locale, preflight.warningCodes?.[index], warning)}</p>)}</details>}</div>}
      {message && (typeof message === "string" || !message.formKey || message.formKey === formKey) && <div role="status" className="mt-3 text-sm">{typeof message === "string" ? message : <>{t(message.key)} {message.value && <bdi dir="auto">{message.value}</bdi>}{message.detail && <details><summary>{t("importTechnicalDetails")}</summary><span dir="auto">{message.detail}</span></details>}</>}</div>}
    </section>
    <hr className="section-divider"/><details ref={catalogRef} id="base-models" className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold marker:text-blue-500"><I18nText message="uiOfficialBaseModels"/></summary>
      <div className="my-4 space-y-2"><p className="max-w-3xl text-sm text-muted">{t("trainingBaseIntro")}</p><p className="text-sm text-muted">{t("trainingBenchmarkIntro")}</p></div>
      {catalogError && <div role="alert" className="text-sm text-red-600"><p>{t(jobErrorMessageKey(catalogError.code) ?? "trainingRegistryFailed")}</p>{catalogError.detail && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{catalogError.detail}</p></details>}</div>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{catalog.map((model) => <article key={model.id} id={"weights-" + model.id} tabIndex={-1} aria-label={model.id.toUpperCase()}
        className={"min-w-0 scroll-mt-24 rounded-lg border bg-background p-4 text-sm focus-visible:outline-2 focus-visible:outline-blue-500 " + (model.id === config.architecture ? "border-blue-500" : "")}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="text-base font-semibold"><bdi>{model.id.toUpperCase()} <span className="text-muted">· {sizeNames[model.id] ?? model.variant}</span></bdi></h3><p className="mt-1 text-sm text-muted">{Object.hasOwn(baseUsageKeys, model.id) ? t(baseUsageKeys[model.id]) : model.usage}</p></div><span role="status"><StatusBadge status={model.state}/></span></div>
        <p className="mt-3 text-sm"><bdi>{formatBytes(model.bytes)}</bdi> · {t("baseLocalFile")}: <strong>{model.localBytes ? formatBytes(model.localBytes) : t("notInstalled")}</strong></p>
        <details className="mt-3 rounded-md border p-3 text-sm"><summary className="cursor-pointer font-medium"><I18nText message="uiBenchmarksAndTechnicalDetails"/></summary><div className="mt-3 grid grid-cols-2 gap-2"><span>{t("uiParameters")} <b>{model.parametersMillions} M</b></span><span>{t("uiInput")} <b>{model.referenceResolution} px</b></span><span>COCO mAP50–95 <b>{model.cocoMap5095}%</b></span><span>{t("uiCompute")} <b>{model.flopsBillions} GFLOPs</b></span><span>{t("uiRelease")} <b>{model.release}</b></span></div>
        <p className="mt-3 text-muted">{t("basePretrainedOn")} <bdi>{model.pretrainedDataset}</bdi>. <a className="text-blue-600 underline" href={model.benchmarkSource} target="_blank" rel="noreferrer"><I18nText message="uiBenchmarkSource"/></a> · <a className="text-blue-600 underline" href={model.sourceUrl} target="_blank" rel="noreferrer"><I18nText message="uiOfficialArtifact"/></a> · <a className="text-blue-600 underline" href={model.licenseUrl} target="_blank" rel="noreferrer"><I18nText message="uiLicense"/></a></p>
        {model.sha256 && <p className="mt-2 break-all text-xs">SHA-256: {model.sha256}</p>}<p className="mt-1 text-xs">{t("baseSource")}: {model.source === "identified-existing-local" ? t("baseLocalIdentified") : model.source ?? t("unavailable")}</p>{model.note && <p className="mt-1 text-xs">{model.note}</p>}</details>
        {["downloading", "cancelling"].includes(model.state) && <div className="mt-3"><progress aria-label={t("weightsDownloading")} className="w-full" max={100} value={model.progress}/><p className="text-xs text-muted">{formatBytes(model.downloadedBytes ?? 0)} / {formatBytes(model.bytes)} · {model.progress == null ? t("weightsDownloading") : model.progress + "%"}</p></div>}
        {actionId === model.id && <p role="status" className="mt-2 text-sm text-muted">{t("working")}</p>}
        {actionError?.id === model.id && <p role="alert" className="mt-2 text-red-600">{t(actionError.key)}</p>}
        {(model.error || ["interrupted", "invalid", "failed", "cancelled"].includes(model.state)) && <div role="alert" className="mt-2 text-xs text-red-600"><p>{t(model.state === "interrupted" ? "baseDownloadInterrupted" : model.state === "invalid" ? "baseDownloadInvalid" : model.state === "cancelled" ? "baseDownloadCancelled" : "trainingDownloadFailed")}</p><details><summary>{t("importTechnicalDetails")}</summary><p>{t("engineUpstreamFailure")}</p></details></div>}
        <fieldset aria-label={model.id.toUpperCase()} className="mt-3 flex min-w-0 flex-wrap gap-2" disabled={busy || !!actionId}>{model.state === "downloading" ? <Button type="button" variant="outline" onClick={() => modelAction(model.id, "cancel")}><I18nText message="uiCancelDownload"/></Button> : model.state === "cancelling" ? <Button type="button" variant="outline" disabled><I18nText message="uiCancelling"/></Button> : model.state === "installed" ? model.source === "official-download" && <Button type="button" variant="outline" onClick={() => modelAction(model.id, "remove")}><I18nText message="uiRemoveManagedWeights"/></Button> : <Button type="button" variant="outline" onClick={() => modelAction(model.id, "install")}>{t(["failed", "cancelled", "interrupted", "invalid"].includes(model.state) ? "trainingRetryInstall" : "trainingInstall")}</Button>}</fieldset>
      </article>)}</div>
    </details>
    <p className="text-xs text-muted">{t("trainingArtifactsHelp")} <Link href="/evaluation" className="text-blue-600 underline"><I18nText message="uiOpenEvaluation"/></Link> {t("trainingEvaluationAfter")}</p>
  </div>;
}
