import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";

export async function managementAccess(request: Request, mutation = false) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ code: "AUTH_REQUIRED", error: "Sign in to continue." }, { status: 401 }) };
  if (mutation) {
    const origin = request.headers.get("origin");
    if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return { error: NextResponse.json({ code: "ORIGIN_UNTRUSTED", error: "This site origin is not trusted." }, { status: 403 }) };
  }
  return { session };
}
