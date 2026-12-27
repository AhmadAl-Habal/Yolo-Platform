"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionError } from "@/lib/action-error";
import type { MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/components/language-provider";

export function ConfirmAction({ label, title, description, onConfirm, disabled, destructive: destructiveProp }: { label: string; title: string; description: string; onConfirm: () => Promise<void>; disabled?: boolean; destructive?: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const id = useId(), dialog = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), cancel = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);
  const destructive = destructiveProp ?? /^delete\b/i.test(label.trim());
  useEffect(() => {
    if (!open) return;
    const opener = trigger.current;
    cancel.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busyRef.current) { event.preventDefault(); setOpen(false); return; }
      if (event.key !== "Tab") return;
      const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []);
      if (!items.length) { event.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); opener?.focus(); };
  }, [open]);
  useEffect(() => { if (!open) return; if (busy) dialog.current?.focus(); else cancel.current?.focus(); }, [open, busy]);
  async function confirm() { if (busyRef.current) return; busyRef.current = true; setBusy(true); setError(""); setErrorKey(null); try { await onConfirm(); setOpen(false); } catch (reason) { setErrorKey(reason instanceof ActionError ? reason.messageKey : null); setError(reason instanceof Error ? reason.message : t("actionFailed")); } finally { busyRef.current = false; setBusy(false); } }
  return <><Button ref={trigger} type="button" variant={destructive ? "destructive" : "outline"} disabled={disabled} onClick={() => { setError(""); setErrorKey(null); setOpen(true); }}>{label}</Button>{open && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/70 p-4" role="presentation"><div ref={dialog} role="alertdialog" tabIndex={-1} aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} className="w-full max-w-sm rounded-xl border bg-card p-5 shadow-2xl"><h2 id={`${id}-title`} className="text-base font-semibold">{title}</h2><p id={`${id}-description`} className="mt-2 text-sm leading-6 text-muted">{description}</p>{(error || errorKey) && <div role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400"><p>{t(errorKey ?? "actionFailed")}</p>{error && <details><summary>{t("importTechnicalDetails")}</summary><p dir="auto">{error}</p></details>}</div>}<div className="mt-5 flex flex-wrap justify-end gap-2"><Button ref={cancel} type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>{t("cancel")}</Button><Button type="button" variant={destructive ? "destructive" : "default"} disabled={busy} onClick={confirm}>{busy && <LoaderCircle size={15} className="animate-spin"/>}{busy ? t("working") : label}</Button></div></div></div>}</>;
}
