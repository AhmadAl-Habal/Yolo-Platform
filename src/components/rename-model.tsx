"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RenameModel({ id, name, onRenamed }: { id: string; name: string; onRenamed?: (name: string) => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/models/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: draft.trim() }) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error ?? "Could not rename model.");
      setEditing(false);
      onRenamed?.(value.name);
      router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not rename model."); }
    finally { setSaving(false); }
  }

  if (!editing) return <Button type="button" variant="outline" className="gap-2" onClick={() => { setDraft(name); setError(""); setEditing(true); }}><Pencil size={14}/>Rename</Button>;
  return <form onSubmit={save} className="flex flex-wrap items-end gap-2">
    <label className="text-xs font-medium text-muted">Model name<input autoFocus className="mt-1 block w-56 max-w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground" value={draft} maxLength={100} onChange={(event) => setDraft(event.target.value)} required/></label>
    <Button type="submit" disabled={saving || !draft.trim()}>{saving ? "Saving…" : "Save"}</Button>
    <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
    {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
  </form>;
}
