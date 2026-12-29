"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/language-provider";

// A browser preference only. Server authorization and historical records are independent.
export const knowledgePreference = "localvision-knowledge-integration";
export const featureKeys = {
  knowledge: knowledgePreference,
  diagnostics: "localvision-storage-diagnostics",
  artifacts: "localvision-training-artifacts",
  sources: "localvision-image-sources",
} as const;
type Feature = keyof typeof featureKeys;
const changed = "localvision:feature-preference";

function enabledFor(feature: Feature) {
  try { return window.localStorage.getItem(featureKeys[feature]) === "on"; }
  catch { return false; }
}

function subscribe(refresh: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === null || Object.values(featureKeys).some(key => key === event.key)) refresh();
  }
  window.addEventListener(changed, refresh);
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.removeEventListener(changed, refresh);
    window.removeEventListener("storage", sync);
    window.removeEventListener("pageshow", refresh);
  };
}

// The server and first hydration render always omit integration UI.
export function useFeature(feature: Feature) {
  return useSyncExternalStore(subscribe, () => enabledFor(feature), () => false);
}

export function knowledgeEnabled() { return enabledFor("knowledge"); }
export function useKnowledgeEnabled() { return useFeature("knowledge"); }

export function FeatureOnly({ feature, children, fallback = null }: { feature: Feature; children: ReactNode; fallback?: ReactNode }) {
  return useFeature(feature) ? children : fallback;
}

export function KnowledgeOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return <FeatureOnly feature="knowledge" fallback={fallback}>{children}</FeatureOnly>;
}

const labels = {
  knowledge: ["knowledgeIntegration", "knowledgeIntegrationHelp"],
  diagnostics: ["enableDiagnostics", "enableDiagnosticsHelp"],
  artifacts: ["originalArtifacts", "originalArtifactsHelp"],
  sources: ["enableImageSources", "enableImageSourcesHelp"],
} as const;

function FeatureSwitch({ feature }: { feature: Feature }) {
  const { t } = useLanguage();
  const enabled = useFeature(feature);
  const [failed, setFailed] = useState(false);
  const id = feature === "knowledge" ? "knowledge-integration" : featureKeys[feature];
  const [label, description] = labels[feature];
  function toggle() {
    try {
      window.localStorage.setItem(featureKeys[feature], enabled ? "off" : "on");
      window.dispatchEvent(new Event(changed));
      setFailed(false);
    } catch { setFailed(true); }
  }
  return <div className="flex items-start justify-between gap-4 py-4 last:pb-0">
    <div className="min-w-0">
      <label htmlFor={id} className="cursor-pointer text-sm font-medium">{t(label)}</label>
      <p id={id + "-help"} className="mt-1 text-sm leading-6 text-muted">{t(description)}</p>
      {feature === "knowledge" && <p className="mt-2 text-xs leading-5 text-muted">{t("knowledgePreferenceScope")}</p>}
      {failed && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{t("featurePreferenceFailed")}</p>}
    </div>
    <button type="button" role="switch" id={id} aria-checked={enabled}
      aria-describedby={id + "-help"} onClick={toggle}
      className="mt-0.5 flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-slate-500 p-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 aria-checked:justify-end aria-checked:bg-blue-600 dark:aria-checked:bg-blue-500">
      <span className="size-5 rounded-full bg-white shadow-sm"/>
    </button>
  </div>;
}

export function OptionalFeatures() {
  const { t } = useLanguage();
  return <section className="min-w-0 rounded-xl border bg-card p-5" aria-labelledby="optional-features">
    <h2 className="font-semibold" id="optional-features">{t("optionalFeatures")}</h2>
    <div className="mt-3 divide-y border-t">
      {(Object.keys(featureKeys) as Feature[]).map(feature => <FeatureSwitch key={feature} feature={feature}/>)}
    </div>
  </section>;
}

export function DisabledFeature() {
  const { t } = useLanguage();
  return <section className="max-w-2xl rounded-xl border bg-card p-5">
    <h1 className="font-semibold">{t("featureDisabled")}</h1>
    <p className="my-2 text-sm text-muted">{t("featureDisabledHelp")}</p>
    <Link className="text-sm text-blue-700 underline dark:text-blue-300" href="/settings">{t("settings")}</Link>
  </section>;
}
