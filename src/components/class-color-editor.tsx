"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function ClassColorEditor({ item }: { item: { id: string; name: string; project: string; color: string } }) {
  const router = useRouter();
  const [color, setColor] = useState(item.color);
  const [saved, setSaved] = useState(item.color);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    if (busy || color === saved) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/classes/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ color }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not save this color.");
      setSaved(body.color); setMessage("Color saved."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save this color."); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3"><span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border border-foreground/30" style={{ backgroundColor: color }}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.name}</p><p className="text-xs text-muted">{item.project}</p></div><label className="flex items-center gap-2 text-xs text-muted">Color<input aria-label={`Color for ${item.name}`} type="color" value={color} onChange={(event) => { setColor(event.target.value); setMessage(""); }} className="h-9 w-11 cursor-pointer rounded border bg-background p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"/></label><Button type="button" variant="outline" disabled={busy || color === saved} onClick={save}>{busy ? "Saving…" : "Save"}</Button>{message && <p role={message === "Color saved." ? "status" : "alert"} className={`w-full text-xs ${message === "Color saved." ? "text-emerald-700 dark:text-emerald-300" : "text-red-600"}`}>{message}</p>}</div>;
}
