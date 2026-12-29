"use client";
import { useEffect, useState } from "react";
import { useFeature } from "@/components/optional-features";
import { I18nCount, I18nText, useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import type { MessageKey } from "@/lib/i18n";
import { formatBytes } from "@/lib/model-presentation";

const diagnosticKeys: Record<string, MessageKey> = { INVALID_MODEL: "diagnosticInvalidModel", MISSING_MODEL: "diagnosticMissingModel", INVALID_IMAGE: "diagnosticInvalidImage", MISSING_IMAGE: "diagnosticMissingImage", MISSING_DATASET: "diagnosticMissingDataset", INVALID_DATASET: "diagnosticInvalidDataset", MISSING_RESULT: "diagnosticMissingResult" };
const areaKeys: Record<string, MessageKey> = { datasets: "storageDatasets", images: "storageImages", models: "storageModels", runs: "storageRuns", training: "storageTraining", analysis: "storageAnalysis", "engine-jobs": "storageEngineJobs", reports: "storageReports", tmp: "storageTemporary" };

type Usage = { areas: Record<string, { bytes: number; files: number }> };
type Scan = Usage & { dryRun: true; missingEntries: { code: string; path: string }[]; potentialOrphans: string[] };

function ScanResults({ full }: { full: boolean }) {
  const { t } = useLanguage();
  const [diagnostics, setResult] = useState<Usage | Scan | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetch(full ? "/api/storage/diagnostics" : "/api/storage/diagnostics?scope=usage", { cache: "no-store", signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!data.areas || (full && data.dryRun !== true)) throw new Error();
        if (!signal.aborted) setResult(data);
      }).catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt, full]);
  if (failed) return <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
    {t("storageScanFailed")}<Button variant="outline" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{t("reviewRetry")}</Button>
  </div>;
  if (!diagnostics) return <p role="status" className="text-sm text-muted">{t(full ? "storageScanning" : "storageCounting")}</p>;
  return <>
    <div className={full ? "rounded-xl border bg-card p-5" : ""}>{full && <h2 className="font-semibold"><I18nText message="storageUsage"/></h2>}<div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(diagnostics.areas).map(([area, value]) => <div key={area} className="rounded-lg border p-3 text-sm"><b className="capitalize">{Object.hasOwn(areaKeys, area) ? <I18nText message={areaKeys[area]}/> : area.replaceAll("-", " ")}</b><p className="text-muted">{formatBytes(value.bytes)} · <I18nCount value={value.files}/> <I18nText message="files"/></p></div>)}</div></div>
    {full && "dryRun" in diagnostics && <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="storageDiagnostics"/></h2><p className="mt-2 text-sm text-muted"><I18nCount value={diagnostics.missingEntries.length}/> <I18nText message={diagnostics.missingEntries.length === 1 ? "missingReference" : "missingReferences"}/> · <I18nCount value={diagnostics.potentialOrphans.length}/> <I18nText message="potentialUnreferenced"/></p><details className="mt-3 text-sm"><summary className="cursor-pointer"><I18nText message="inspectFindings"/></summary><div className="mt-2 grid gap-3 md:grid-cols-2"><div><h3 className="font-medium"><I18nText message="missingArtifacts"/></h3><ul className="mt-1 max-h-64 overflow-auto [overflow-wrap:anywhere] text-xs text-muted">{diagnostics.missingEntries.map((item, index) => <li key={index}><I18nText message={diagnosticKeys[item.code]}/> : <bdi dir="ltr">{item.path}</bdi></li>)}</ul></div><div><h3 className="font-medium"><I18nText message="potentialOrphans"/></h3><ul className="mt-1 max-h-64 overflow-auto [overflow-wrap:anywhere] text-xs text-muted">{diagnostics.potentialOrphans.map((item) => <li key={item} dir="ltr">{item}</li>)}</ul></div></div></details><p className="mt-3 text-xs text-muted"><I18nText message="cleanupDisabled"/></p></section>}
  </>;
}

function UsageOnDemand() {
  const [open, setOpen] = useState(false);
  return <details className="rounded-xl border bg-card p-5" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold"><I18nText message="storageUsage"/></summary>
    {open && <div className="mt-3"><ScanResults full={false}/></div>}
  </details>;
}

export function StorageScan() {
  return useFeature("diagnostics") ? <ScanResults full/> : <UsageOnDemand/>;
}
