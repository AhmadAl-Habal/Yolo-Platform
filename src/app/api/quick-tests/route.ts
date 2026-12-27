import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { aiEngine, EngineError, engineErrorResponse, engineErrorStatus } from "@/server/ai/client";
import { verifyTrustedModel } from "@/server/models/readiness";
import { generatedFileName, storagePath } from "@/server/storage/service";
import { quickTestInput, type QuickTestConfig } from "@/server/quick-test";
import { modelDisplayName } from "@/lib/model-presentation";
import { cleanupAbandonedQuickTests } from "@/server/quick-test-cleanup";
import { validateIdentifierConfig } from "@/server/identifier-config";

export async function POST(request: Request) {
  try {
    if (!await auth.api.getSession({ headers: await headers() })) return NextResponse.json({ code: "AUTH_REQUIRED", error: "Sign in to continue." }, { status: 401 });
    const origin = request.headers.get("origin");
    if (!origin || !(await auth.$context).isTrustedOrigin(origin)) return NextResponse.json({ code: "ORIGIN_UNTRUSTED", error: "This site origin is not trusted." }, { status: 403 });
    // Cleanup is maintenance; a stale filesystem error must not block a new test.
    try { await cleanupAbandonedQuickTests(); } catch { /* retry on a later request */ }
    const form = await request.formData();
    const input = quickTestInput.safeParse({ modelId: form.get("modelId"), confidence: form.get("confidence") ?? undefined, iou: form.get("iou") ?? undefined, device: form.get("device") });
    if (!input.success) return NextResponse.json({ code: "QUICK_SETTINGS_INVALID", error: "Check the inference settings." }, { status: 400 });
    const upload = form.get("image");
    if (!(upload instanceof File) || !/^image\/(jpeg|png|webp|bmp)$/.test(upload.type) || !upload.size || upload.size > 25 * 1024 * 1024) return NextResponse.json({ code: "QUICK_IMAGE_INVALID", error: "Choose a JPEG, PNG, WebP or BMP image under 25 MB." }, { status: 400 });
    const model = await db.modelRecord.findUnique({ where: { id: input.data.modelId }, include: { project: true } });
    if (!model || model.archivedAt || model.project.status !== "ACTIVE") return NextResponse.json({ code: "MODEL_UNAVAILABLE", error: "Select an available model from an active project." }, { status: 404 });
    const readiness = await verifyTrustedModel(model);
    if (!readiness.ready || !model.artifactKey) return NextResponse.json({ code: readiness.code, error: readiness.detail }, { status: 422 });
    let identifierConfig;
    try { const raw = form.get("identifierConfig"); identifierConfig = validateIdentifierConfig(typeof raw === "string" && raw ? JSON.parse(raw) : undefined, model.classMappingJson); }
    catch { return NextResponse.json({ code: "QUICK_IDENTIFIER_INVALID", error: "Choose valid, distinct plate and vehicle class names from this model." }, { status: 400 }); }
    const bytes = Buffer.from(await upload.arrayBuffer());
    let dimensions: ReturnType<typeof imageSize>;
    try { dimensions = imageSize(bytes); } catch { return NextResponse.json({ code: "QUICK_IMAGE_UNREADABLE", error: "The image could not be decoded." }, { status: 400 }); }
    if (!dimensions.width || !dimensions.height) return NextResponse.json({ code: "QUICK_IMAGE_UNREADABLE", error: "The image dimensions are unavailable." }, { status: 400 });
    const health = await aiEngine.health();
    if (health.status !== "ready") return NextResponse.json({ code: "ENGINE_UNREACHABLE", error: "The AI engine is unavailable. Start it and try again." }, { status: 503 });
    try { const validation = await aiEngine.validateModel(model.artifactKey); if (validation.valid !== true || validation.task !== "detect") throw new Error("This checkpoint is not a compatible object-detection model."); }
    catch (error) { if (error instanceof EngineError) return NextResponse.json(engineErrorResponse(error), { status: engineErrorStatus(error) }); return NextResponse.json({ code: "MODEL_INCOMPATIBLE", error: "Could not load a compatible detection checkpoint." }, { status: 422 }); }
    const hash = createHash("sha256").update(bytes).digest("hex");
    let image = await db.libraryImage.findFirst({ where: { projectId: model.projectId, hash } });
    let temporaryImageId: string | undefined;
    let temporaryFile: string | undefined;
    if (!image) {
      const extension = upload.type === "image/png" ? "png" : upload.type === "image/webp" ? "webp" : upload.type === "image/bmp" ? "bmp" : "jpg";
      const fileName = generatedFileName(extension);
      const root = storagePath("images", model.projectId);
      await mkdir(root, { recursive: true }); temporaryFile = path.join(root, fileName); await writeFile(temporaryFile, bytes);
      try { image = await db.libraryImage.create({ data: { projectId: model.projectId, fileName: upload.name.slice(0, 255), storageKey: `${model.projectId}/${fileName}`, hash, mimeType: upload.type, width: dimensions.width, height: dimensions.height, bytes: bytes.length } }); temporaryImageId = image.id; }
      catch { await rm(temporaryFile, { force: true }); temporaryFile = undefined; image = await db.libraryImage.findFirst({ where: { projectId: model.projectId, hash } }); if (!image) throw new Error("Could not register the uploaded image."); }
    }
    const config: QuickTestConfig = { quickTest: true, saved: false, modelId: model.id, imageIds: [image.id], temporaryImageId, confidence: input.data.confidence, iou: input.data.iou, device: input.data.device, identifierConfig };
    let job;
    try { job = await db.job.create({ data: { projectId: model.projectId, type: "ANALYSIS", name: `Quick Test · ${modelDisplayName(model)}`.slice(0, 100), state: "QUEUED", configurationJson: JSON.stringify(config) } }); }
    catch (error) { if (temporaryImageId) { await db.libraryImage.delete({ where: { id: temporaryImageId } }); if (temporaryFile) await rm(temporaryFile, { force: true }); } throw error; }
    try { await aiEngine.submitInference({ jobId: job.id, projectId: model.projectId, modelId: model.id, modelKey: model.artifactKey, imageIds: [image.id], imageKeys: [image.storageKey], confidence: input.data.confidence, iou: input.data.iou, device: input.data.device, identifierConfig }); }
    catch (error) { await db.job.update({ where: { id: job.id }, data: { state: "FAILED", error: error instanceof Error ? error.message : "AI engine unavailable", finishedAt: new Date() } }); return error instanceof EngineError ? NextResponse.json({ ...engineErrorResponse(error), jobId: job.id }, { status: engineErrorStatus(error) }) : NextResponse.json({ code: "JOB_SUBMISSION_FAILED", error: "Could not submit inference. This temporary attempt will be cleaned up automatically.", jobId: job.id }, { status: 503 }); }
    return NextResponse.json({ jobId: job.id, state: job.state }, { status: 202 });
  } catch { console.error("Quick Test start failed", { category: "QUICK_START_FAILED" }); return NextResponse.json({ code: "QUICK_START_FAILED", error: "Could not start the Quick Test. Try again." }, { status: 500 }); }
}
