import type { Metadata } from "next";
import { Toaster } from "sonner";
import { ThemeScript } from "@/components/theme-script";
import "./globals.css";
export const metadata: Metadata = { title: { default: "LocalVision AI", template: "%s · LocalVision AI" }, description: "A local-first object detection platform." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en" className="h-full" data-theme="light" suppressHydrationWarning><body className="min-h-full bg-background font-sans text-foreground antialiased"><ThemeScript />{children}<Toaster richColors position="bottom-right" /></body></html>; }
