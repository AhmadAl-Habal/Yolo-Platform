"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const schema = z.object({ email: z.string().email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
type SignInValues = z.infer<typeof schema>;

export default function SignInPage() {
  const router = useRouter();
  const [message, setMessage] = useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignInValues>({ resolver: zodResolver(schema) });
  async function submit(values: SignInValues) { setMessage(undefined); const { error } = await authClient.signIn.email({ ...values, rememberMe: true }); if (error) { setMessage("Unable to sign in with those credentials."); return; } router.replace("/dashboard"); router.refresh(); }
  return <main className="grid min-h-screen place-items-center p-5"><section className="w-full max-w-md rounded-xl border bg-card p-7 shadow-sm"><div className="mb-8"><div className="mb-5 grid h-10 w-10 place-items-center rounded-lg bg-blue-600 text-white"><LockKeyhole size={19}/></div><p className="text-sm font-medium text-blue-600">LocalVision AI</p><h1 className="mt-1 text-2xl font-semibold">Sign in to your workspace</h1><p className="mt-2 text-sm text-muted">Use the administrator account created during local setup.</p></div><form className="space-y-5" onSubmit={handleSubmit(submit)}><label className="block text-sm font-medium">Email<input autoComplete="email" className="mt-1.5 h-10 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus:border-blue-500" {...register("email")} /></label>{errors.email && <p className="-mt-3 text-sm text-red-600">{errors.email.message}</p>}<label className="block text-sm font-medium">Password<input type="password" autoComplete="current-password" className="mt-1.5 h-10 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus:border-blue-500" {...register("password")} /></label>{errors.password && <p className="-mt-3 text-sm text-red-600">{errors.password.message}</p>}{message && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{message}</p>}<Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting && <LoaderCircle className="mr-2 animate-spin" size={16}/>}Sign in</Button></form><p className="mt-6 border-t pt-5 text-xs leading-5 text-muted">Public registration is disabled. Create the first administrator with the documented command before starting the application.</p></section></main>;
}
