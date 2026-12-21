import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/server/auth/require-session";

export default async function PlatformLayout({ children }: Readonly<{ children: React.ReactNode }>) { const session = await requireSession(); return <AppShell userName={session.user.name}>{children}</AppShell>; }
