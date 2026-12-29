"use client";
import { useKnowledgeEnabled } from "@/components/optional-features";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import type { MessageKey } from "@/lib/i18n";
import { suggestOcrClasses, type IdentifierConfig } from "@/lib/ocr-classes";
export type { IdentifierConfig } from "@/lib/ocr-classes";

type Metadata = { classes: string[]; config: IdentifierConfig | null; disabled: boolean; previous?: IdentifierConfig };
type Props = {
  modelId: string; onChange: (config: IdentifierConfig | null) => void;
  onBlock?: (reason: MessageKey | null) => void;
};

export function IdentifierConfigFields({ modelId, onChange, onBlock }: Props) {
  const knowledge = useKnowledgeEnabled();
  const { t } = useLanguage();
  const [classes, setClasses] = useState<string[]>([]);
  const [selection, setSelection] = useState<IdentifierConfig>({ plateClasses: [], vehicleClasses: [] });
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [attempt, retry] = useState(0);
  const url = `/api/models/${encodeURIComponent(modelId)}/identifier-config`;
  useEffect(() => {
    if (!modelId) return;
    let active = true;
    fetch(url, { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      const metadata: Metadata = await response.json();
      if (!active) return;
      const labels = [...new Set(metadata.classes)];
      const suggestion = suggestOcrClasses(labels);
      const next = metadata.config ?? metadata.previous ?? suggestion.selection;
      const useOcr = !metadata.disabled && (!!metadata.config || suggestion.certain);
      setClasses(metadata.config || metadata.previous || suggestion.relevant ? labels : []);
      setSelection(next); setEnabled(useOcr); setMessage(null);
      onChange(useOcr ? next : null); onBlock?.(null);
    }).catch(() => {
      if (!active) return;
      setMessage("identifierLoadFailed"); onChange(null); onBlock?.(null);
    });
    return () => { active = false; };
  }, [modelId, url, attempt, onChange, onBlock]);

  function update(active: boolean, next: IdentifierConfig) {
    setMessage(null); setEnabled(active); setSelection(next);
    const valid = next.plateClasses.length > 0 && next.vehicleClasses.length > 0;
    onChange(active && valid ? next : null);
    onBlock?.(active && !valid ? "ocrChoose" : null);
  }
  async function save() {
    setSaving(true); setMessage(null);
    try {
      const response = await fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ config: enabled ? selection : null }) });
      setMessage(response.ok ? "identifierSaved" : "identifierSaveFailed");
    } catch { setMessage("identifierSaveFailed"); }
    finally { setSaving(false); }
  }
  if (!modelId) return null;
  if (message === "identifierLoadFailed") return <div role="alert" className="text-sm">{t(message)} <button type="button" className="underline" onClick={() => { onBlock?.("ocrLoading"); retry(n => n + 1); }}>{t("ocrRetry")}</button></div>;
  if (!classes.length) return null;
  const invalid = enabled && (!selection.plateClasses.length || !selection.vehicleClasses.length);
  return <fieldset disabled={saving} className="min-w-0 space-y-3 rounded-lg border bg-background p-3 text-sm">
    <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={enabled} onChange={event => update(event.target.checked, selection)}/>{t("ocrTitle")}</label>
    <p className="text-xs text-muted">{t(knowledge ? "ocrGuide" : "visionOnlyOcrGuide")} {t(enabled ? "ocrPersist" : "ocrConfirm")}</p>
    {enabled && <div className="grid gap-3 sm:grid-cols-2">
      {(["plateClasses", "vehicleClasses"] as const).map(role => {
        const values = selection[role], plate = role === "plateClasses";
        const excluded = selection[plate ? "vehicleClasses" : "plateClasses"];
        return <fieldset key={role} className="min-w-0 space-y-1">
          <legend className="mb-1 font-medium">{t(plate ? "identifierPlateClasses" : "identifierVehicleClasses")}</legend>
          {classes.map(name => <label key={name} className="flex items-center gap-2 break-all has-disabled:opacity-60">
            <input type="checkbox" dir="auto" value={name} checked={values.includes(name)}
              disabled={excluded.includes(name) || (values.length >= 10 && !values.includes(name))}
              onChange={event => update(true, { ...selection, [role]: event.target.checked ? [...values, name] : values.filter(item => item !== name) })}/>
            <bdi>{name}</bdi>
          </label>)}
        </fieldset>;
      })}
    </div>}
    {invalid && <p role="alert">{t("ocrChoose")}</p>}
    <Button type="button" variant="outline" disabled={invalid || saving} onClick={save}>{t("identifierSave")}</Button>
    {message && <p role="status">{t(message)}</p>}
  </fieldset>;
}
