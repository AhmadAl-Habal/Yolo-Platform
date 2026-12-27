"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Tooltip({ label, content, children, className = "" }: { label: string; content: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const show = (element: HTMLButtonElement) => {
    setDialog(element.closest("dialog"));
    setOpen(true);
  };
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | null>(null);
  const cancelHide = () => { if (hideTimer.current !== null) window.clearTimeout(hideTimer.current); hideTimer.current = null; };
  const scheduleHide = () => { cancelHide(); hideTimer.current = window.setTimeout(() => setOpen(false), 120); };
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const anchor = trigger.current?.getBoundingClientRect(), popup = panel.current;
      if (!anchor || !popup) return;
      const width = Math.min(320, window.innerWidth - 24);
      popup.style.width = `${width}px`;
      const left = Math.max(12, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - 12));
      const height = popup.getBoundingClientRect().height;
      const below = anchor.bottom + 8 + height <= window.innerHeight || anchor.top < height + 8;
      popup.style.left = `${left}px`;
      popup.style.top = `${Math.max(12, Math.min(below ? anchor.bottom + 8 : anchor.top - height - 8, window.innerHeight - height - 12))}px`;
      popup.style.visibility = "visible";
    };
    position();
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const outside = (event: PointerEvent) => { const target = event.target; if (target instanceof Node && !trigger.current?.contains(target) && !panel.current?.contains(target)) setOpen(false); };
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("resize", position); window.removeEventListener("scroll", position, true); window.removeEventListener("keydown", close); document.removeEventListener("pointerdown", outside); if (hideTimer.current !== null) window.clearTimeout(hideTimer.current); };
  }, [open]);
  return <><button ref={trigger} type="button" aria-label={label} aria-describedby={open ? id : undefined} aria-expanded={open} className={`inline-flex cursor-help items-center justify-center rounded-md outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`} onMouseEnter={event => { cancelHide(); show(event.currentTarget); }} onMouseLeave={scheduleHide} onFocus={event => show(event.currentTarget)} onBlur={() => setOpen(false)} onClick={(event) => { event.stopPropagation(); show(event.currentTarget); }}>{children}</button>
    {open && createPortal(<div ref={panel} id={id} role="tooltip" onMouseEnter={cancelHide} onMouseLeave={scheduleHide} className="fixed z-[70] max-h-[calc(100vh-1.5rem)] overflow-y-auto whitespace-normal rounded-xl border border-border bg-card p-4 text-start text-xs font-normal leading-5 text-foreground shadow-2xl dark:shadow-black/40" style={{ visibility: "hidden" }}>{content}</div>, dialog ?? document.body)}
  </>;
}
