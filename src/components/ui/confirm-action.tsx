"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ConfirmAction({ label, title, description, onConfirm, disabled }: { label: string; title: string; description: string; onConfirm: () => Promise<void>; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm() { if (busy) return; setBusy(true); setError(""); try { await onConfirm(); setOpen(false); } catch (reason) { setError(reason instanceof Error ? reason.message : "The action failed."); } finally { setBusy(false); } }
  return <><Button type="button" variant="destructive" disabled={disabled} onClick={() => setOpen(true)}>{label}</Button>{open && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4" role="presentation"><div role="alertdialog" aria-modal="true" aria-labelledby="confirm-action-title" aria-describedby="confirm-action-description" className="w-full max-w-sm rounded-xl border bg-card p-5 shadow-2xl"><h2 id="confirm-action-title" className="text-base font-semibold">{title}</h2><p id="confirm-action-description" className="mt-2 text-sm leading-6 text-muted">{description}</p>{error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Keep</Button><Button type="button" variant="destructive" disabled={busy} onClick={confirm}>{busy && <LoaderCircle size={15} className="animate-spin"/>}{busy ? "Working…" : label}</Button></div></div></div>}</>;
}
