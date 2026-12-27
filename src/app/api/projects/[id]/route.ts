import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { archiveProject, deleteProject, projectDependencies, restoreProject, updateProject, ProjectServiceError } from "@/server/projects/service";

type Context = { params: Promise<{ id: string }> };
async function authorized(request: Request, mutation: boolean) {
  try {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ code: "AUTH_REQUIRED", error: "Unauthorized" }, { status: 401 }) };
  if (mutation) {
    const origin = request.headers.get("origin");
    if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return { error: NextResponse.json({ code: "ORIGIN_UNTRUSTED", error: "Untrusted origin" }, { status: 403 }) };
  }
  return { session };
  } catch { console.error("Project authorization failed", { category: "PROJECT_ACCESS_FAILED" }); return { error: NextResponse.json({ code: "PROJECT_ACCESS_FAILED", error: "Could not access the project." }, { status: 500 }) }; }
}
export async function GET(request: Request, context: Context) {
  try {
  const access = await authorized(request, false); if (access.error) return access.error;
  const { id } = await context.params;
  const project = await db.project.findUnique({ where: { id } });
  if (!project) return NextResponse.json({ code: "PROJECT_NOT_FOUND", error: "Project not found." }, { status: 404 });
  const [dependencies, latestActivity] = await Promise.all([projectDependencies(id), db.activity.findFirst({ where: { projectId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } })]);
  return NextResponse.json({ ...project, dependencies, lastActivityAt: latestActivity?.createdAt ?? null });
  } catch { console.error("Project load failed", { category: "PROJECT_ACCESS_FAILED" }); return NextResponse.json({ code: "PROJECT_ACCESS_FAILED", error: "Could not access the project." }, { status: 500 }); }
}
export async function PATCH(request: Request, context: Context) {
  const access = await authorized(request, true); if (access.error) return access.error;
  const { id } = await context.params;
  try {
    const body = await request.json();
    const project = body.status === "ARCHIVED" ? await archiveProject(id, access.session!.user.id) : body.status === "ACTIVE" ? await restoreProject(id, access.session!.user.id) : await updateProject(id, body, access.session!.user.id);
    return NextResponse.json(project);
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ code: "PROJECT_FIELDS_INVALID", error: "Review the project fields.", fields: Object.fromEntries(error.issues.map((issue) => [issue.path[0], issue.message])) }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ code: "PROJECT_FIELDS_INVALID", error: "Review the project fields." }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ code: "PROJECT_DUPLICATE", error: "This project identifier is already in use.", fields: { slug: "Choose another identifier." } }, { status: 409 });
    if (error instanceof ProjectServiceError) return NextResponse.json({ code: error.code, error: error.message }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return NextResponse.json({ code: "PROJECT_NOT_FOUND", error: "Project not found." }, { status: 404 });
    console.error("Project update failed", { category: "PROJECT_UPDATE_FAILED" }); return NextResponse.json({ code: "PROJECT_UPDATE_FAILED", error: "Could not update the project." }, { status: 500 });
  }
}
export async function DELETE(request: Request, context: Context) {
  const access = await authorized(request, true); if (access.error) return access.error;
  try {
    const body = await request.json();
    await deleteProject((await context.params).id, String(body.confirmName ?? ""), access.session!.user.id);
    return new NextResponse(null, { status: 204 });
  } catch (error) { if (error instanceof ProjectServiceError) return NextResponse.json({ code: error.code, error: error.message }, { status: 409 }); if (error instanceof SyntaxError) return NextResponse.json({ code: "PROJECT_CONFIRM_REQUIRED", error: "Confirm the project name." }, { status: 409 }); console.error("Project deletion failed", { category: "PROJECT_DELETE_FAILED" }); return NextResponse.json({ code: "PROJECT_DELETE_FAILED", error: "Could not delete the project." }, { status: 500 }); }
}
