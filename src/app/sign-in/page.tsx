"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { LanguageSwitcher, useLanguage } from "@/components/language-provider";

const schema = z.object({ email: z.string().email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
type SignInValues = z.infer<typeof schema>;

export default function SignInPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [message, setMessage] = useState<"signInFailed" | "signInNetwork">();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignInValues>({ resolver: zodResolver(schema) });
  async function submit(values: SignInValues) { setMessage(undefined); try { const { error } = await authClient.signIn.email({ ...values, rememberMe: true }); if (error) { setMessage("signInFailed"); return; } router.replace("/dashboard"); router.refresh(); } catch { setMessage("signInNetwork"); } }
  return <main className="grid min-h-screen place-items-center p-5"><section className="w-full max-w-md rounded-xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-4 flex items-center justify-end gap-2"><LanguageSwitcher/><ThemeToggle/></div><div className="mb-8"><div className="mb-5 grid h-10 w-10 place-items-center rounded-lg bg-blue-600 text-white"><LockKeyhole size={19}/></div><p className="text-sm font-medium text-blue-600">LocalVision AI</p><h1 className="mt-1 text-2xl font-semibold">{t("signInTitle")}</h1><p className="mt-2 text-sm text-muted">{t("signInDescription")}</p></div><form noValidate aria-busy={isSubmitting} className="space-y-5" onSubmit={handleSubmit(submit)}><label className="block text-sm font-medium">{t("email")}<input dir="ltr" type="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} autoComplete="email" className="mt-1.5 h-10 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus:border-blue-500" {...register("email")} /></label>{errors.email && <p id="email-error" role="alert" className="-mt-3 text-sm text-red-700 dark:text-red-300">{t("emailError")}</p>}<label className="block text-sm font-medium">{t("password")}<input dir="ltr" type="password" required aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} autoComplete="current-password" className="mt-1.5 h-10 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus:border-blue-500" {...register("password")} /></label>{errors.password && <p id="password-error" role="alert" className="-mt-3 text-sm text-red-700 dark:text-red-300">{t("passwordError")}</p>}{message && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{t(message)}</p>}<Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting && <LoaderCircle className="animate-spin" size={16}/>}{t("signIn")}</Button></form><p className="mt-6 border-t pt-5 text-xs leading-5 text-muted">{t("registrationDisabled")}</p></section></main>;
}
