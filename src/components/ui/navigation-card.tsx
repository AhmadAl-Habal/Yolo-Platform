"use client";

import type { ComponentPropsWithoutRef } from "react";

const interactive = 'a,button,input,select,textarea,option,label,details,summary,dialog,form,video,audio,pre,[role="log"],[contenteditable],[role="presentation"],[role="button"],[role="link"],[role="dialog"],[role="alertdialog"],[data-card-ignore]';

// Keep the real link (or preview button) as the sole keyboard destination.
// The article is never a second link and never contains nested link targets.
export function NavigationCard({ enabled = true, ...props }: ComponentPropsWithoutRef<"article"> & {enabled?: boolean}) {
  return <article {...props} data-navigation-card={enabled || undefined} onClick={enabled ? event=>{
    const {target,currentTarget} = event;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !(target instanceof Element) || !currentTarget.contains(target) || target.closest(interactive)) return;
    const selected = window.getSelection();
    if (selected && !selected.isCollapsed && selected.rangeCount && selected.getRangeAt(0).intersectsNode(currentTarget)) return;
    currentTarget.querySelector<HTMLElement>("[data-card-primary]")?.click();
  } : undefined}/>;
}
