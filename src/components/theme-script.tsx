"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useRef } from "react";

const initializeTheme = "try { const theme = localStorage.getItem('localvision-theme'); if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme; } catch {}";

export function ThemeScript() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />;
  });
  return null;
}
