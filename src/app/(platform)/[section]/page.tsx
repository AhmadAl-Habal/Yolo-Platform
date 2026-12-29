import { OptionalFeatures } from "@/components/optional-features";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher, I18nText } from "@/components/language-provider";
import { PageHeader } from "@/components/ui/page-header";
export default async function SettingsPage({ params }: { params: Promise<{ section: string }> }) { const { section } = await params; if (section !== "settings") notFound(); return <div className="space-y-6"><PageHeader section="System" title="Settings" sectionKey="system" titleKey="settings" descriptionKey="settingsDesc" description="Local configuration for the web application and AI engine."/><hr className="section-divider"/><div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
    <OptionalFeatures/>
    <div className="space-y-5">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold"><I18nText message="displaySettings"/></h2>
        <div className="mt-3 flex items-center justify-between border-t py-3 text-sm"><I18nText message="language"/><LanguageSwitcher/></div>
        <div className="flex items-center justify-between border-t pt-3 text-sm"><I18nText message="themeChoice"/><ThemeToggle/></div>
      </section>
      <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="settingsLocalEnvironment"/></h2><p className="mt-2 text-sm leading-6 text-muted"><I18nText message="settingsEnvironmentHelp"/></p><p className="mt-3 text-sm text-muted"><I18nText message="settingsSee"/> <Link className="text-blue-600 underline dark:text-blue-400" href="/system-status"><I18nText message="status"/></Link> <I18nText message="settingsStatusHelp"/></p></section></div></div></div>; }
