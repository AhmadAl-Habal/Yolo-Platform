import { NextResponse } from "next/server";
import { managementAccess } from "@/server/management/access";
import { exportModelPackage, ModelPackageError } from "@/server/models/portable-package";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await managementAccess(request); if (access.error) return access.error;
  try { const bytes = await exportModelPackage((await params).id); return new NextResponse(new Uint8Array(bytes), { headers: { "content-type": "application/zip", "content-disposition": "attachment; filename=localvision-model.zip", "cache-control": "private, no-store" } }); }
  catch (error) { if (error instanceof ModelPackageError) return NextResponse.json({ code: error.code, error: error.message }, { status: 422 }); console.error("Model package export failed", { category: "MODEL_EXPORT_FAILED" }); return NextResponse.json({ code: "MODEL_EXPORT_FAILED", error: "Could not export the model. Check local storage and server logs." }, { status: 422 }); }
}
