"use client";

import { Moon, Sun } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { t } = useLanguage();
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("localvision-theme", next); } catch { /* Theme remains usable when storage is unavailable. */ }
  }
  return <Button aria-label={t("themeToggle")} variant="ghost" className="w-9 px-0" onClick={toggle}><Sun size={17} className="hidden dark:block"/><Moon size={17} className="dark:hidden"/></Button>;
}
