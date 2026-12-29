import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { headers } from "next/headers";
import { db } from "@/server/db/client";
import { DuplicateDatasetArchive, DatasetArchiveError, importYoloDataset } from "@/server/datasets/service";
import { datasetIssueText } from "@/lib/dataset-issues";

function failure(code: string, status: number) {
  const message = datasetIssueText("en", code, "");
  return NextResponse.json({ code: "IMPORT_FAILED", error: message, issue: { code, message, level: "error" } }, { status });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ code: "UNAUTHORIZED", error: "Unauthorized" }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return NextResponse.json({ code: "UNTRUSTED_ORIGIN", error: "Untrusted origin" }, { status: 403 });
  const projectId = (await params).id;
  if (!await db.project.findUnique({ where: { id: projectId } })) return NextResponse.json({ code: "PROJECT_NOT_FOUND", error: "Project not found." }, { status: 404 });
  const tooLarge = () => NextResponse.json({ code: "ARCHIVE_TOO_LARGE", error: "Dataset ZIP exceeds the 512 MiB upload limit.", fields: { archive: "Choose a smaller ZIP archive." } }, { status: 413 });
  // Bound large requests before buffering when Content-Length is provided. Allow multipart headers.
  if (Number(request.headers.get("content-length")) > 513 * 1024 * 1024) return tooLarge();
  let form: FormData;
  try { form = await request.formData(); }
  catch { return failure("UPLOAD_INCOMPLETE", 400); }
  const archive = form.get("archive");
  const name = form.get("name");
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) return NextResponse.json({ code: "INVALID_NAME", error: "Enter a dataset name of 2–100 characters.", fields: { name: "Enter a dataset name of 2–100 characters." } }, { status: 400 });
  if (!(archive instanceof File) || !archive.size) return NextResponse.json({ code: "ARCHIVE_REQUIRED", error: "Choose a YOLO ZIP archive.", fields: { archive: "Choose a YOLO ZIP archive." } }, { status: 400 });
  if (archive.size > 512 * 1024 * 1024) return tooLarge();
  try {
    return NextResponse.json(await importYoloDataset(projectId, name.trim(), archive, session.user.id), { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateDatasetArchive) return NextResponse.json({ code: "DUPLICATE_ARCHIVE", error: "This ZIP matches the latest ready version." }, { status: 409 });
    if (error instanceof DatasetArchiveError) return NextResponse.json({ code: "IMPORT_FAILED", error: error.issue.message, issue: error.issue }, { status: 400 });
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOSPC" || code === "EDQUOT") return failure("DATASET_DISK_FULL", 507);
    if (code === "EACCES" || code === "EPERM" || code === "EROFS") return failure("DATASET_PERMISSION", 500);
    if (code === "ENAMETOOLONG") return failure("DATASET_PATH_LENGTH", 400);
    console.error("Dataset import failed", { code: code ?? "UNKNOWN" });
    return NextResponse.json({ code: "IMPORT_FAILED", error: "Dataset import failed." }, { status: 500 });
  }
}
