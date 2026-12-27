"use client";
import { Info } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { terminology, type TermKey } from "@/lib/terminology";
import { terminologyAr } from "@/lib/terminology-ar";
import { useLanguage } from "@/components/language-provider";

export function InfoTooltip({ term }: { term: TermKey }) {
  const { locale } = useLanguage();
  const item = locale === "ar" ? terminologyAr[term] : terminology[term];
  return <Tooltip label={locale === "ar" ? `حول ${item.label}` : `About ${item.label}`} className="h-6 w-6 align-middle text-muted" content={<><p className="font-semibold">{item.label}</p><p className="mt-1">{item.meaning}</p>{"effect" in item && <p className="mt-2 text-muted">{item.effect}</p>}{"start" in item && <p className="mt-2 border-t pt-2 text-muted"><b className="text-foreground">{locale === "ar" ? "توصية البدء:" : "Starting recommendation:"}</b> {item.start}</p>}</>}><Info size={15}/></Tooltip>;
}
