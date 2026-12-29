"use client";
import { YoloExport } from "./yolo-export";
import { knowledgeEnabled, useKnowledgeEnabled } from "@/components/optional-features";
import { KnowledgeLink, scopedHref, useProjectScope } from "./project-context";
import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { VisionStudio } from "@/components/vision-studio";
import { formatCount } from "@/lib/i18n";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import { csvRows, identifierKey } from "@/lib/knowledge";
import type { KnowledgeDisplay, KnowledgeView } from "@/server/knowledge/linking";
import type { VisionImage } from "@/lib/vision-viewer";
import { useLanguage } from "@/components/language-provider";
import { viewerText, viewerStatus, viewerErrorKey, type ViewerText } from "@/lib/i18n-viewer";

type Detection = { classIndex: number; className: string; confidence: number; boxPixelsXYXY: number[] };
type OcrResult = { status: string; text: string; confidence: number | null; engine?: string; verification?: { status: string; text: string; confidence: number | null; engine?: string } };
type ResultImage = { imageId?: string; annotatedKey?: string; width: number; height: number; processingMilliseconds: number; detections: Detection[]; identifierObservations?: Array<{ detectionIndex: number; ocr: OcrResult; normalizedIdentifier: string; association: { status: string; vehicleIndex: number | null }; vehicleDetectionIndices?: number[]; manualAssociation?: { vehicleIndex: number | null }; lastOcrRetry?: OcrResult }> };
export type Predictions = { images: ResultImage[]; imageCount?: number; detectionCount?: number; durationSeconds?: number; device?: string };
type ImageInfo = Record<string, { fileName: string; source?: string; batch?: string }>;
export type ManualLink = import("@/server/knowledge/review").LinkChange;
function download(name: string, content: string, type: string) { const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([content], { type })); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); }

type Observation = NonNullable<ResultImage["identifierObservations"]>[number];
type Choice = { id: string; name: string; identifier?: string | null };
type Action = "association" | "ocr" | "lookup" | "direct" | "choices" | "confirm" | "manage";
const inputClass = "mt-1 block w-full min-w-0 rounded-md border bg-background p-2 text-sm";
const panel = "min-w-0 space-y-2 rounded-xl border bg-background p-3 text-sm [&_button]:h-auto [&_button]:min-h-9 [&_button]:max-w-full [&_button]:py-1.5";
function score(value?: number | null) {
  return value == null ? "—" : (100 * value).toFixed(2) + "%";
}

function RecordCard({ record, knowledge, title }: { record: KnowledgeDisplay; knowledge: KnowledgeView; title: string }) {
  const { t, locale } = useLanguage();
  const tr = (key: ViewerText) => viewerText(locale, key);
  return <article className="min-w-0 space-y-2 rounded-lg border bg-card p-3 [overflow-wrap:anywhere]">
    <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">{title}</p>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <bdi className="font-semibold">{record.recordName}</bdi>
      {record.recordIdentifier && <bdi className="rounded-md border px-2 font-mono font-bold">{record.recordIdentifier}</bdi>}
    </div>
    {record.description && <p dir="auto" className="text-xs text-muted">{record.description}</p>}
    <dl className="grid grid-cols-2 gap-2 border-t pt-2">
      {knowledge.fields.filter(field => field.visibleInInspector && record.values[field.key] != null).map(field =>
        <div className="min-w-0" key={field.key}><dt className="text-xs text-muted"><bdi>{field.label}</bdi></dt><dd className="font-medium"><bdi>{String(record.values[field.key])}</bdi></dd></div>)}
    </dl>
    {record.recordId && <KnowledgeLink projectId={knowledge.projectId} recordId={record.recordId}/>}
    {record.historical && <details className="text-xs text-muted"><summary className="cursor-pointer">{tr("Saved link snapshot")}</summary>
      {record.linkedAt && <p>{new Date(record.linkedAt).toLocaleString(locale)}</p>}
      {record.identifierEntered && <p>{tr("Lookup identifier")} · <bdi>{record.identifierEntered}</bdi></p>}
      <p>{tr("Editing the record does not change this result.")}</p>
    </details>}
    {record.method === "automatic-ocr" && <p className="text-xs">{t("reviewCheck")}</p>}
  </article>;
}

function DetectionReview({ jobId, imageId, detectionIndex, detections, knowledge, observation, link, suggestion, temporary, staged,
  saving, saveError, onBusy, onLink, onSave, onObservation }: {
  jobId: string; imageId: string; detectionIndex: number; detections: Detection[]; knowledge: KnowledgeView | null;
  observation?: Observation; link?: KnowledgeDisplay; suggestion?: KnowledgeDisplay; temporary: boolean; staged: boolean;
  saving?: boolean; saveError?: string; onBusy: (busy: boolean) => void; onSave?: () => void;
  onLink: (result: KnowledgeDisplay, change: ManualLink) => void;
  onObservation: (result: Observation) => void;
}) {
  const { locale, t } = useLanguage();
  const tr = (key: ViewerText) => viewerText(locale, key);
  const reading = observation?.lastOcrRetry ?? observation?.ocr;
  const associated = observation?.manualAssociation ?? observation?.association;
  const [vehicle, setVehicle] = useState(String(associated?.vehicleIndex ?? ""));
  const [identifier, setIdentifier] = useState((link?.method === "identifier" && link.identifierEntered) || reading?.text || "");
  const [candidate, setCandidate] = useState<KnowledgeDisplay | undefined>(link?.recordId ? undefined : suggestion);
  const [records, setRecords] = useState<Choice[] | null>(null);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState("");
  const [pending, setPending] = useState<Action | null>(null);
  const [feedback, setFeedback] = useState<{ action: Action; message: string; error?: boolean } | null>(null);
  const lock = useRef(false);
  const target = { jobId, imageId, detectionIndex };
  const busy = !!pending || saving;
  const filtered = records?.filter(row => [row.name, row.identifier].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));
  const selected = filtered?.find(item => item.id === choice);
  const vehicleLabel = (index: number) => "#" + (index + 1) + " · " + (detections[index]?.className ?? "—");
  const cross = reading?.verification;
  const conflict = cross?.text && identifierKey(cross.text) !== identifierKey(reading?.text ?? "");
  const area = (action: Action) => ["choices", "direct"].includes(action) ? "direct" : action === "confirm" ? "lookup" : action;
  function notice(action: Action, fallback?: React.ReactNode) {
    const current = feedback && area(feedback.action) === action ? feedback : null;
    const waiting = pending && area(pending) === action;
    return <div role={current?.error ? "alert" : "status"} aria-live="polite" className={"min-h-5 text-xs leading-5 " +
      (current?.error ? "text-red-700 dark:text-red-300" : current ? "font-medium text-emerald-700 dark:text-emerald-300" : "text-muted")}>
      {waiting ? <span className="inline-flex items-center gap-2"><span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent"/>
        {pending === "ocr" ? tr("Reading…") : pending === "lookup" ? t("reviewSearching") : pending === "choices" ? t("reviewLoading") :
          temporary && pending !== "association" ? t("reviewPreview") : t("reviewSaving")}</span> : current?.message ?? fallback}
    </div>;
  }
  async function run(action: Action, task: () => Promise<void>) {
    if (lock.current || saving) return;
    lock.current = true; setPending(action); onBusy(true); setFeedback(null);
    try { await task(); }
    catch (error) {
      const code = error instanceof RequestError ? error.code : undefined;
      const viewerKey = viewerErrorKey(code);
      const engineKey = jobErrorMessageKey(code);
      if (code === "RECORD_INACTIVE") { setCandidate(undefined); setChoice(""); setRecords(null); }
      const message = code === "RECORD_INACTIVE" ? t("reviewInactive") : code === "IDENTIFIER_REQUIRED" ? t("reviewInvalid") :
        viewerKey ? tr(viewerKey) : engineKey ? t(engineKey) : t(action === "confirm" || action === "direct" ? "reviewLinkFailed" : "reviewRequest");
      setFeedback({ action, message, error: true });
    } finally { setPending(null); onBusy(false); lock.current = false; }
  }
  async function lookup(value: string) {
    setCandidate(undefined);
    if (!value.trim() || value.length > 160) throw new RequestError("IDENTIFIER_REQUIRED");
    const result = await requestJson("/api/knowledge/links", { ...target, action: "lookup", identifier: value });
    if (!result.candidate) throw new Error();
    setCandidate(result.candidate);
  }
  function change(action: Action, draft: Omit<ManualLink, "imageId" | "detectionIndex">) {
    return run(action, async () => {
      const payload = { imageId, detectionIndex, ...draft };
      const result = await requestJson("/api/knowledge/links", { jobId, ...payload });
      if (!result.link || (!!result.previewOnly !== temporary) || (!temporary && !result.link.historical) ||
          ((action === "confirm" || action === "direct") && !result.link.recordId)) throw new Error();
      onLink(result.link, payload); setCandidate(undefined);
      setFeedback({ action, message: t(temporary ? "reviewPending" : draft.action === "unlink" ? "reviewRemoved" : draft.action === "refresh" ? "reviewUpdated" : "reviewSaved") });
    });
  }
  function getChoices() {
    if (!knowledge) return;
    return run("choices", async () => {
      setChoice(""); setRecords(null);
      const result = await requestJson("/api/projects/" + encodeURIComponent(knowledge.projectId) + "/knowledge?choices=active");
      if (!Array.isArray(result.recordChoices)) throw new Error();
      setRecords(result.recordChoices);
    });
  }
  const lookupText = !candidate ? (link?.recordId ? t("reviewChange") : link?.status === "archived-or-unavailable" ? t("reviewInactive") : t("reviewReady")) : candidate.status === "ambiguous" ? t("reviewAmbiguous") :
    candidate.status === "archived-or-unavailable" ? t("reviewInactive") : candidate.recordId ? t("reviewExact") :
    <>{t("reviewMissing")} <bdi>{knowledge?.projectName ?? t("project")}</bdi> · <bdi>{candidate.identifierEntered}</bdi></>;
  return <section aria-label={knowledge ? tr("Knowledge for selected detection") : tr("OCR status")} className="min-w-0 space-y-3">
    {observation && reading && <>
      <section aria-busy={pending === "ocr"} className={panel}>
        <h4 className="font-semibold">{t("ocrTitle")}</h4>
        <p className="text-xs text-muted">{observation.lastOcrRetry && <>{tr("Latest retry")} · </>}{viewerStatus(locale,reading.status)}</p>
        <bdi dir="auto" className="block rounded-md bg-background px-2 py-1 font-mono text-lg font-bold tracking-wide" aria-live="polite">{reading.text || tr("No text")}</bdi>
        <p className="flex flex-wrap justify-between gap-1 text-sm">{t("reviewOcrScore")} <bdi className="font-semibold tabular-nums">{score(reading.confidence)}</bdi></p>
        {reading.engine && <p className="text-xs">{tr("OCR engine")} · <bdi>{reading.engine}</bdi></p>}
        {reading.status === "unavailable" && <p>{t(knowledge ? "reviewUnavailable" : "visionOnlyOcrUnavailable")}</p>}
        {conflict && <p className="text-amber-800 dark:text-amber-200">{t(knowledge ? "reviewCross" : "visionOnlyOcrConflict")}</p>}
        <Button type="button" variant="outline" disabled={busy} onClick={() => run("ocr", async () => {
          const { result } = await requestJson("/api/identifier-ocr",target);
          if (!result) throw new Error();
          onObservation({ ...observation, lastOcrRetry: result });
          setIdentifier(result.text || ""); setCandidate(undefined);
          if (knowledge && knowledgeEnabled() && result.status === "recognized" && result.text?.trim()) await lookup(result.text);
        })}>{tr("Retry OCR")}</Button>
        {(pending === "ocr" || feedback?.action === "ocr") && notice("ocr")}
        <details className="text-xs text-muted"><summary className="cursor-pointer">{tr("Technical details")}</summary>
          <p>{t("reviewOcrOriginal")} · <bdi>{observation.ocr.engine} {observation.ocr.text} {score(observation.ocr.confidence)}</bdi></p>
          {observation.lastOcrRetry && <p>{tr("Latest retry")} · <bdi>{reading.engine} {reading.text}</bdi></p>}
          {cross && <p>{t("reviewCrossCheck")} · <bdi>{cross.engine} {cross.text || viewerStatus(locale, cross.status)} {score(cross.confidence)}</bdi></p>}
        </details>
      </section>
      {knowledge && <section className={panel}>
        <h4 className="font-semibold">{t("reviewVehicle")}</h4>
        <p>{observation.manualAssociation ? t("reviewManual") : viewerStatus(locale,observation.association.status)} · <bdi>{associated?.vehicleIndex == null ? tr("No vehicle selected") : vehicleLabel(associated.vehicleIndex)}</bdi></p>
        {!observation.manualAssociation && observation.association.status !== "associated" && <p className="text-xs text-muted">{t("reviewAssociation")}</p>}
        <details className="space-y-2"><summary className="cursor-pointer text-sm underline">{tr("Review association")}</summary>
          <p className="text-xs text-muted">{t("reviewVehicleNote")}</p>
          <select aria-label={tr("Review association")} className={inputClass} value={vehicle} disabled={busy} onChange={e => { setVehicle(e.target.value); setFeedback(null); }}>
            <option value="">{tr("No vehicle selected")}</option>
            {observation.vehicleDetectionIndices?.map(index => <option value={index} key={index}>{vehicleLabel(index)}</option>)}
          </select>
          <Button variant="outline" disabled={busy} onClick={() => run("association",async () => {
            const { manualAssociation } = await requestJson("/api/identifier-association", { ...target, vehicleIndex: vehicle === "" ? null : Number(vehicle) });
            if (!manualAssociation) throw new Error();
            onObservation({ ...observation, manualAssociation });
            setFeedback({ action: "association", message: tr("Manual association saved.") });
          })}>{tr("Save association")}</Button>
          {notice("association")}
        </details>
      </section>}
    </>}
    {knowledge && <section className={panel}>
      <h4 className="font-semibold">{t("reviewLookup")}</h4>
      <KnowledgeLink projectId={knowledge.projectId} name={knowledge.projectName}/>
      {link?.recordId && <p className="text-xs font-medium">{link.method === "class" ? tr("General class association") : link.method === "automatic-ocr" ? t("reviewConsensus") : t(staged ? "reviewPending" : "reviewSnap")} · <bdi>{link.recordName}</bdi></p>}
      <label className="block text-xs">{t("reviewIdentifier")}
        <input dir="auto" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={identifier} disabled={busy} className={inputClass} onChange={e => { setIdentifier(e.target.value); setCandidate(undefined); setFeedback(null); }}/>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => run("lookup",() => lookup(identifier))}>{tr("Match identifier")}</Button>
        {candidate?.recordId && <Button type="button" disabled={busy} onClick={() => change("confirm",{ identifier, expectedRecordId: candidate.recordId! })}>{t("reviewConfirm")}</Button>}
      </div>
      {notice("lookup",lookupText)}
      {candidate?.recordId && <><RecordCard record={candidate} title={t("reviewCandidate")} knowledge={knowledge}/><p className="text-xs text-muted">{t("reviewCheck")}</p></>}
      {link?.recordId && <RecordCard record={link} knowledge={knowledge} title={link.method === "class" ? tr("General class association") : link.method === "automatic-ocr" ? t("reviewConsensus") : t(staged ? "reviewPending" : "reviewSnap")}/>}
      <details className="space-y-2 border-t pt-2" onToggle={e => { if (e.currentTarget.open && !records?.length) void getChoices(); }}>
        <summary className="cursor-pointer font-medium">{tr("Link a record directly")}</summary>
        {!!records?.length && <>
          <input className={inputClass} aria-label={tr("Search records")} placeholder={tr("Search records")} value={query} disabled={busy} onChange={e => { setQuery(e.target.value); setChoice(""); setFeedback(null); }}/>
          <select className={inputClass} aria-label={tr("Select knowledge record")} value={choice} disabled={busy} onChange={e => { setChoice(e.target.value); setFeedback(null); }}>
            <option value="">{tr("Choose a record")}</option>
            {filtered?.map(item => <option key={item.id} value={item.id}>{item.name} {item.identifier}</option>)}
          </select>
          {selected && <p><bdi>{selected.name} · {selected.identifier}</bdi></p>}
          <Button disabled={busy || !selected} onClick={() => change("direct", { recordId: choice })}>{tr("Link record")}</Button>
        </>}
        {notice("direct",records?.length === 0 ? t("reviewEmpty") : filtered?.length === 0 ? t("reviewFiltered") : tr("Choose a record"))}
        {!records && !busy && <Button variant="outline" onClick={getChoices}>{t("reviewRetry")}</Button>}
      </details>
      <div className="flex flex-wrap gap-2">
        {link?.recordId && <Button variant="outline" disabled={busy} onClick={() => change("manage",{ action:"unlink" })}>{tr("Unlink")}</Button>}
        {!observation && <Button variant="outline" disabled={busy} onClick={() => change("manage",{ action:"refresh" })}>{tr("Refresh class link")}</Button>}
      </div>
      {(pending === "manage" || feedback?.action === "manage") && notice("manage")}
      {temporary && onSave && <div className="space-y-2 border-t pt-2"><p className="text-xs">{t(staged ? "reviewPending" : "reviewSaveHelp")}</p>
        <Button type="button" disabled={busy} onClick={onSave}>{t(saving ? "reviewSavingResult" : "uiSaveToResults")}</Button>{saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}</div>}
    </section>}
  </section>;
}

class RequestError extends Error {
  constructor(public code?: string) { super("Review request failed"); }
}
async function requestJson(url: string, data?: object) {
  const response = await fetch(url, data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new RequestError(body.code);
  return body;
}

export function ResultViewer({ jobId, predictions, knowledge: context, imageInfo, classColors, temporary = false, onLinkChange, onSave, saving, saveError, onBusy }: { jobId: string; predictions: Predictions; knowledge: KnowledgeView | null; imageInfo: ImageInfo; classColors: Record<string, string>; temporary?: boolean; onSave?: () => void; saving?: boolean; saveError?: string; onBusy?: (busy: boolean) => void; onLinkChange?: (change: ManualLink) => void }) {
  const { locale, t } = useLanguage(); const tr = (key: ViewerText) => viewerText(locale, key);
  const knowledge = useKnowledgeEnabled() ? context : null;
  const [links, setLinks] = useState<Record<string, KnowledgeDisplay>>(context?.links ?? {});
  useProjectScope(onSave ? undefined : context?.projectId);
  const [updates, setUpdates] = useState<Record<string, Observation>>({});
  const [staged, setStaged] = useState<Record<string, boolean>>({});
  const [reviewBusy, setReviewBusy] = useState(false);
  const preferred = predictions.images.map((image,index) => {
    const observations = image.identifierObservations;
    const focus = observations?.find(obs => knowledge?.candidates?.[`${index}:${obs.detectionIndex + 1}`]?.recordId) ?? observations?.[0];
    return focus ? `${index}:${focus.detectionIndex + 1}` : null;
  });
  const distribution = Object.entries(predictions.images.flatMap((item) => item.detections).reduce<Record<string, number>>((counts, item) => { counts[item.className] = (counts[item.className] ?? 0) + 1; return counts; }, {})).sort((a, b) => b[1] - a[1]);
  const images: VisionImage[] = predictions.images.map((item, index) => ({ id: item.imageId ?? `image-${index}`, name: item.imageId && imageInfo[item.imageId]?.fileName || `${tr("Image")} ${formatCount(index + 1, locale)}`, src: item.imageId ? `/api/images/${item.imageId}` : "", width: item.width, height: item.height, source: item.imageId ? imageInfo[item.imageId]?.source : undefined, durationMs: item.processingMilliseconds, annotatedSrc: item.annotatedKey ? `/api/jobs/${jobId}/annotated/${item.annotatedKey.split("/").at(-1)}` : null, boxes: item.detections.flatMap((detection, position) => detection.boxPixelsXYXY.length === 4 && detection.boxPixelsXYXY.every(Number.isFinite) ? [{ id: `${index}:${position + 1}`, classIndex: detection.classIndex, className: detection.className, confidence: detection.confidence, color: classColors[detection.className] ?? "#2563eb", xyxy: detection.boxPixelsXYXY as [number, number, number, number] }] : []) }));
  const imageCount = predictions.imageCount ?? images.length;
  const detectionCount = predictions.detectionCount ?? distribution.reduce((sum, item) => sum + item[1], 0);
  const csv = () => csvRows([["imageId", "classIndex", "className", "confidence", "x1", "y1", "x2", "y2"], ...predictions.images.flatMap((item) => item.detections.map((detection) => [item.imageId ?? "", detection.classIndex, detection.className, detection.confidence, ...detection.boxPixelsXYXY]))]);
  const knowledgeCsv = () => csvRows([["imageId", "detectionIndex", "className", "matchStatus", "matchMethod", "recordName", "linkedAt", "metadata"], ...predictions.images.flatMap((item, imageIndex) => item.detections.map((detection, position) => { const link = links[`${imageIndex}:${position + 1}`]; return [item.imageId ?? "", position + 1, detection.className, link?.status ?? "not-configured", link?.method ?? "", link?.recordName ?? "", link?.linkedAt ?? "", JSON.stringify(link?.values ?? {})]; }))]);
  return <div className="min-w-0 space-y-5 [overflow-wrap:anywhere]"><section className="rounded-xl border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{formatCount(imageCount, locale)} {tr(imageCount === 1 ? "image" : "images")} · {formatCount(detectionCount, locale)} {tr(detectionCount === 1 ? "detection" : "detections")} <InfoTooltip term="detection"/></p><p className="mt-1 text-sm text-muted">{predictions.device ?? tr("Device unavailable")} · {predictions.durationSeconds != null ? `${predictions.durationSeconds.toFixed(2)} ${tr("seconds")}` : tr("Duration unavailable")} {tr("total processing time")}</p><p className="mt-1 text-xs text-muted">{tr("Counts sum detections across images; they do not represent unique physical objects.")}</p>{context && (knowledge || (onSave && context.modelName)) && <div className="mt-2 flex flex-wrap gap-2 text-sm"><KnowledgeLink projectId={context.projectId} name={context.projectName}/>{onSave && <bdi>{context.modelName}</bdi>}</div>}
      {temporary && <p className="text-sm text-muted">{t(knowledge ? "reviewSaveHelp" : "visionOnlySaveHelp")}</p>}</div><div className="flex min-w-0 flex-wrap items-center gap-3"><YoloExport jobId={jobId} count={predictions.images.length}/>
        <details className="text-sm"><summary className="py-2 text-muted">{t("exportOther")}</summary><div className="mt-2 flex flex-wrap gap-3"><Button variant="outline" onClick={() => download("analysis-results.json", JSON.stringify(predictions, null, 2), "application/json")}>{tr("Export JSON")}</Button><Button variant="outline" onClick={() => download("analysis-results.csv", csv(), "text/csv; charset=utf-8")}>{tr("Export CSV")}</Button>{knowledge && <Button variant="outline" onClick={() => download("analysis-knowledge.csv", knowledgeCsv(), "text/csv; charset=utf-8")}>{tr("Export knowledge CSV")}</Button>}</div></details>{!temporary && <Link href={`${scopedHref("/analysis-jobs",context?.projectId)}#job-${jobId}`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">{tr("Originating job")}</Link>}</div></div><div className="mt-3 flex flex-wrap gap-2 text-xs">{distribution.length ? distribution.map(([name, count]) => <span key={name} className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1"><span className="h-3 w-3 rounded-full border border-foreground/30" style={{ backgroundColor: classColors[name] ?? "#2563eb" }}/>{name} · {formatCount(count, locale)}</span>) : <span className="text-muted">{tr("No detections")}</span>}</div></section>
    <hr className="section-divider"/><VisionStudio images={images} mode="prediction" preferredBoxIds={preferred} renderSelection={(box, image) => {
      const [imageIndex, number] = box.id.split(":").map(Number);
      const item = predictions.images[imageIndex];
      const observation = updates[box.id] ?? item.identifierObservations?.find(obs => obs.detectionIndex === number - 1);
      if (!knowledge && !observation) return null;
      return <DetectionReview key={`${box.id}:${!!knowledge}`} jobId={jobId} imageId={image.id} detectionIndex={number - 1} detections={item.detections}
        observation={observation} knowledge={knowledge} link={knowledge ? links[box.id] : undefined} temporary={temporary} staged={!!staged[box.id]}
        suggestion={updates[box.id]?.lastOcrRetry ? undefined : knowledge?.candidates?.[box.id]} saving={saving || reviewBusy} saveError={saveError} onSave={onSave}
        onObservation={next => setUpdates(current => ({ ...current, [box.id]: next }))}
        onBusy={value => { setReviewBusy(value); onBusy?.(value); }}
        onLink={(link, change) => {
          setLinks(current => ({ ...current, [box.id]: link }));
          if (temporary) { setStaged(current => ({ ...current, [box.id]: true })); onLinkChange?.(change); }
        }}/>;
    }}/>
  </div>;
}
