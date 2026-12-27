"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { modelValidationMessageKey } from "@/lib/model-validation-message";
import type { MessageKey } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function RenameModel({ id, name, onRenamed }: { id: string; name: string; onRenamed?: (name: string) => void }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    setSaving(true); setError(null);
    try {
      const response = await fetch(`/api/models/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: draft.trim() }) });
      const value = await response.json();
      if (!response.ok) { setError(modelValidationMessageKey(value.code) ?? "modelUpdateFailed"); return; }
      setEditing(false);
      onRenamed?.(value.name);
      router.refresh();
    } catch { setError("modelUpdateFailed"); }
    finally { setSaving(false); }
  }

  if (!editing) return <Button type="button" variant="outline" className="gap-2" onClick={() => { setDraft(name); setError(null); setEditing(true); }}><Pencil size={14}/>{t("uiRename")}</Button>;
  return <form onSubmit={save} className="flex flex-wrap items-end gap-2">
    <label className="text-xs font-medium text-muted">{t("catalogModelName")}<input autoFocus className="mt-1 block w-56 max-w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground" value={draft} maxLength={100} onChange={(event) => setDraft(event.target.value)} required/></label>
    <Button type="submit" disabled={saving || !draft.trim()}>{t(saving ? "classSaving" : "uiSave")}</Button>
    <Button type="button" variant="ghost" onClick={() => setEditing(false)}>{t("cancel")}</Button>
    {error && <div role="alert" className="w-full text-xs text-red-600">{t(error)}</div>}
  </form>;
}
