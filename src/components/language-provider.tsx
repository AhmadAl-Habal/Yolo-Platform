"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { translate, type Locale, type MessageKey } from "@/lib/i18n";
import { formatUtcDate, formatDuration, formatPercent, modelDisplayName } from "@/lib/model-presentation";
import { formatCount } from "@/lib/i18n";

type LanguageContextValue = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: MessageKey) => string };
const LanguageContext = createContext<LanguageContextValue>({ locale: "en", setLocale: () => {}, t: (key) => translate("en", key) });
export function LanguageProvider({ initialLocale, children }: { initialLocale: Locale; children: React.ReactNode }) {
  const [locale, setLocaleState] = useState(initialLocale);
  function setLocale(value: Locale) { document.cookie = `localvision-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax`; setLocaleState(value); }
  useEffect(() => { document.documentElement.lang = locale; document.documentElement.dir = locale === "ar" ? "rtl" : "ltr"; }, [locale]);
  const value = useMemo(() => ({ locale, setLocale, t: (key: MessageKey) => translate(locale, key) }), [locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useLanguage() { return useContext(LanguageContext); }
/** Render a typed interface message in a server or client component. */
export function I18nText({ message }: { message: MessageKey }) {
  const { t } = useLanguage();
  return t(message);
}
export function I18nCount({ value }: { value: number }) { const { locale } = useLanguage(); return formatCount(value, locale); }
export function I18nDate({ value }: { value: string | Date | null | undefined }) { const { locale } = useLanguage(); return formatUtcDate(value, true, locale); }
export function I18nDuration({ value }: { value: number | null | undefined }) { const { locale } = useLanguage(); return formatDuration(value, locale); }
export function I18nPercent({ value }: { value: number | null | undefined }) { const { locale } = useLanguage(); return formatPercent(value, locale); }
const activityKeys: Record<string, MessageKey> = { "project.created": "activityProjectCreated", "project.updated": "activityProjectUpdated", "project.archived": "activityProjectArchived", "project.restored": "activityProjectRestored", "project.deleted": "activityProjectDeleted", "dataset.imported": "activityDatasetImported", "model.updated": "activityModelUpdated", "model.deleted": "activityModelDeleted", "catalog.model.created": "activityCatalogModel", "catalog.images.created": "activityCatalogImages", "catalog.class.created": "activityCatalogClass", "catalog.source.created": "activityCatalogSource", "catalog.field.created": "activityCatalogField" };
export function I18nActivity({ action }: { action: string }) { const { t } = useLanguage(); return Object.hasOwn(activityKeys, action) ? t(activityKeys[action]) : action.replaceAll(".", " "); }
export function I18nJobName({ name, type, createdAt }: { name: string | null; type: string; createdAt: string | Date }) { const { t, locale } = useLanguage(); return name?.trim() || `${t(type === "TRAINING" ? "jobFallbackTraining" : "jobFallbackAnalysis")} · ${t("historyCreated")} ${formatUtcDate(createdAt, true, locale)}`; }
export function I18nModelName({ model }: { model: { name: string | null; architecture: string | null; createdAt: string | Date | null | undefined } }) { const { locale } = useLanguage(); return <bdi dir="auto">{modelDisplayName(model, locale)}</bdi>; }
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLanguage();
  return <label className="flex items-center gap-2 text-sm"><span className="sr-only">{t("language")}</span><select aria-label={t("language")} value={locale} onChange={(event) => setLocale(event.target.value === "ar" ? "ar" : "en")} className="rounded-md border bg-background px-2 py-1.5 text-sm"><option value="en">English</option><option value="ar">العربية</option></select></label>;
}
