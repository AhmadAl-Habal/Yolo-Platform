import type { Metadata } from "next";
import { Toaster } from "sonner";
import { ThemeScript } from "@/components/theme-script";
import { cookies } from "next/headers";
import { LanguageProvider } from "@/components/language-provider";
import { parseLocale } from "@/lib/i18n";
import "./globals.css";
export const metadata: Metadata = { title: { default: "LocalVision AI", template: "%s · LocalVision AI" }, description: "A local-first object detection platform." };
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { const locale = parseLocale((await cookies()).get("localvision-language")?.value); return <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="h-full" data-theme="light" suppressHydrationWarning><body className="min-h-full bg-background font-sans text-foreground antialiased"><ThemeScript /><LanguageProvider initialLocale={locale}>{children}<Toaster richColors position="bottom-right" /></LanguageProvider></body></html>; }
