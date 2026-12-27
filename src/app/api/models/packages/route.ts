import { NextResponse } from "next/server";
import { managementAccess } from "@/server/management/access";
import { importModelPackage, inspectModelPackage, ModelPackageError } from "@/server/models/portable-package";

export async function POST(request: Request) {
  const access = await managementAccess(request, true); if (access.error) return access.error;
  const form = await request.formData();
  const projectId = form.get("projectId"), archive = form.get("archive");
  if (typeof projectId !== "string" || !(archive instanceof File) || !archive.size || archive.size > 200 * 1024 * 1024) return NextResponse.json({ code: "PACKAGE_INPUT_INVALID", error: "Choose a project and a model package under 200 MB." }, { status: 400 });
  try {
    const bytes = Buffer.from(await archive.arrayBuffer());
    inspectModelPackage(bytes);
    const model = await importModelPackage(projectId, bytes);
    return NextResponse.json({ id: model.id, name: model.name, status: model.status, message: "Package integrity verified. The model remains untrusted until an administrator explicitly validates the checkpoint." }, { status: 201 });
  } catch (error) { return NextResponse.json({ code: error instanceof ModelPackageError ? error.code : "PACKAGE_INVALID", error: error instanceof ModelPackageError ? error.message : "Invalid model package. Check the server logs." }, { status: 400 }); }
}
