"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useLanguage } from "@/components/language-provider";

export function SignOutButton() { const router = useRouter(); const { t } = useLanguage(); const [busy, setBusy] = useState(false); return <Button variant="ghost" disabled={busy} className="justify-start gap-2" onClick={async () => { setBusy(true); try { await authClient.signOut(); router.replace("/sign-in"); router.refresh(); } catch { setBusy(false); } }}><LogOut size={16} /> {t(busy ? "signingOut" : "signOut")}</Button>; }
