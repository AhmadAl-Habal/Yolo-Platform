/** Isolated end-to-end HTTP check. It never writes to the owner's database or artifact root. */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { copyFile, link, mkdir, readFile, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { hashPassword } from "better-auth/crypto";

const root = process.cwd();
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl?.startsWith("file:")) throw new Error("A local SQLite DATABASE_URL is required.");
const sourceDb = path.resolve(root, "prisma", sourceUrl.slice(5));
const id = randomUUID().replaceAll("-", "");
const tempDbName = `vision-studio-verify-${id}.db`;
const tempDb = path.join(root, "prisma", tempDbName);
const tempStorage = path.join(root, "storage", `vision-studio-verify-${id}`);
const sourceStorage = path.resolve(root, process.env.STORAGE_ROOT ?? "storage/files");
const python = path.join(root, "ai", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const children: ChildProcess[] = [];
const logs: string[] = [];
let verificationDb: { $disconnect(): Promise<void> } | undefined;
type QuickResult = { state: string; error?: string | null; classColors: Record<string, string>; predictions: { imageCount: number; detectionCount: number; durationSeconds: number; images: Array<{ imageId: string; annotatedKey: string; width: number; height: number; processingMilliseconds: number; detections: Array<{ className: string; confidence: number; boxPixelsXYXY: number[] }> }> } };
async function safeCleanupTarget(target: string, parent: string) { const resolvedParent = await realpath(parent); const resolvedTarget = await realpath(target).catch(() => path.resolve(target)); const relative = path.relative(resolvedParent, resolvedTarget); if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Unsafe verification cleanup path."); }
async function freePort() { const server = createServer(); await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve)); const port = (server.address() as { port: number }).port; await new Promise<void>((resolve) => server.close(() => resolve())); return port; }
function start(label: string, command: string, args: string[], env: NodeJS.ProcessEnv) { const child = spawn(command, args, { cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); children.push(child); for (const stream of [child.stdout, child.stderr]) stream?.on("data", (part) => { const line = String(part); logs.push(`${label}: ${line.slice(-500)}`); if (logs.length > 40) logs.shift(); }); return child; }
async function waitHttp(url: string, headers: HeadersInit = {}) { const deadline = Date.now() + 120000; while (Date.now() < deadline) { try { const response = await fetch(url, { headers, signal: AbortSignal.timeout(2000) }); if (response.status < 500) return; } catch { /* still starting */ } await new Promise((resolve) => setTimeout(resolve, 750)); } throw new Error(`Local service did not start: ${url}`); }
async function json(response: Response) { const body = await response.json(); if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`); return body; }
async function absent(file: string) { try { await stat(file); return false; } catch { return true; } }

async function main() {
  assert.equal((await stat(sourceDb)).isFile(), true);
  const source = new Database(sourceDb, { readonly: true, fileMustExist: true });
  try { await source.backup(tempDb); } finally { source.close(); }
  const database = new Database(tempDb);
  const admin = database.prepare("SELECT id, email FROM User WHERE role = 'ADMIN' LIMIT 1").get() as { id: string; email: string } | undefined;
  assert.ok(admin, "An administrator must exist in the source database.");
  const model = database.prepare("SELECT id, projectId, artifactKey FROM ModelRecord WHERE status = 'VALIDATED' AND artifactKey IS NOT NULL LIMIT 1").get() as { id: string; projectId: string; artifactKey: string } | undefined;
  assert.ok(model, "A trusted trained model must exist.");
  const [artifactProject, artifactFile, extra] = model.artifactKey.split("/");
  assert.equal(artifactProject, model.projectId); assert.equal(extra, undefined);
  const password = `Verify-${randomUUID()}-Secret`;
  const hashed = await hashPassword(password);
  database.prepare("DELETE FROM Session").run();
  assert.equal(database.prepare("UPDATE Account SET password = ? WHERE userId = ? AND providerId = 'credential'").run(hashed, admin.id).changes, 1);
  database.close();
  const modelFolder = path.join(tempStorage, "models", model.projectId);
  await mkdir(modelFolder, { recursive: true });
  const sourceArtifact = path.join(sourceStorage, "models", model.projectId, artifactFile);
  await link(sourceArtifact, path.join(modelFolder, artifactFile)); // hardlink: no second checkpoint copy
  await copyFile(`${sourceArtifact}.manifest.json`, path.join(modelFolder, `${artifactFile}.manifest.json`));
  const samples = (await readdir(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test"))).filter((name) => /\.jpe?g$/i.test(name)).slice(0, 2);
  assert.equal(samples.length, 2, "Two held-out test images are required.");
  const webPort = await freePort(), enginePort = await freePort();
  const base = `http://127.0.0.1:${webPort}`;
  const env: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: `file:./${tempDbName}`, STORAGE_ROOT: tempStorage, BETTER_AUTH_URL: base, AI_ENGINE_URL: `http://127.0.0.1:${enginePort}`, NODE_ENV: "production", ALLOW_INITIAL_ADMIN_CREATION: "false" };
  start("engine", python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", String(enginePort)], { ...env, PYTHONPATH: path.join(root, "ai", "src"), PYTHONUTF8: "1" });
  start("web", process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(webPort)], env);
  await waitHttp(`${base}/sign-in`);
  await waitHttp(`${env.AI_ENGINE_URL}/health`, { "x-localvision-token": process.env.AI_ENGINE_TOKEN ?? "" });
  const unauth = await fetch(`${base}/api/quick-tests/${id}`); assert.equal(unauth.status, 401);
  const login = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ email: admin.email, password }) });
  await json(login);
  const cookie = login.headers.getSetCookie().map((part) => part.split(";")[0]).join("; "); assert.ok(cookie, "Sign-in must return a session cookie.");
  const authHeaders = { cookie };
  const untrusted = await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { ...authHeaders, origin: "http://untrusted.invalid" }, body: new FormData() }); assert.equal(untrusted.status, 403);
  const invalid = new FormData(); invalid.set("modelId", model.id); invalid.set("confidence", "0"); invalid.set("iou", "0.7"); invalid.set("device", "cpu"); invalid.set("image", new File(["bad"], "bad.jpg", { type: "image/jpeg" }));
  const invalidResponse = await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { ...authHeaders, origin: base }, body: invalid }); assert.equal(invalidResponse.status, 400);
  const runs: Array<{ jobId: string; imageId: string; annotatedKey: string; temporaryImageId?: string; detections: number; duration: number }> = [];
  for (const sample of samples) {
    const bytes = await readFile(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test", sample));
    const form = new FormData(); form.set("modelId", model.id); form.set("confidence", "0.25"); form.set("iou", "0.7"); form.set("device", "cpu"); form.set("image", new File([bytes], sample, { type: "image/jpeg" }));
    const submitted = await json(await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { ...authHeaders, origin: base }, body: form })) as { jobId: string };
    assert.ok(submitted.jobId);
    let result: QuickResult | null = null;
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) {
      result = await json(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: authHeaders })) as QuickResult;
      if (["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result.state)) break;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    assert.equal(result?.state, "COMPLETED", result?.error ?? "Quick Test did not complete.");
    assert.ok(result);
    assert.equal(result.predictions.imageCount, 1);
    assert.equal(result.predictions.images.length, 1);
    assert.ok(Number.isFinite(result.predictions.durationSeconds));
    const resultImage = result.predictions.images[0];
    assert.ok(resultImage.width > 0 && resultImage.height > 0);
    assert.ok(Number.isFinite(resultImage.processingMilliseconds));
    assert.ok(resultImage.detections.every((d: { boxPixelsXYXY: number[]; confidence: number }) => d.boxPixelsXYXY.length === 4 && d.boxPixelsXYXY.every(Number.isFinite) && d.confidence >= 0 && d.confidence <= 1));
    for (const detection of resultImage.detections) assert.ok(/^#[0-9a-f]{6}$/i.test(result.classColors[detection.className] ?? ""), "Detections must have class colors.");
    const imageResponse = await fetch(`${base}/api/images/${resultImage.imageId}`, { headers: authHeaders }); assert.equal(imageResponse.status, 200);
    const raster = await fetch(`${base}/api/jobs/${submitted.jobId}/annotated/${resultImage.annotatedKey.split("/").at(-1)}`, { headers: authHeaders }); assert.equal(raster.status, 200);
    const pendingPage = await fetch(`${base}/results/${submitted.jobId}`, { headers: authHeaders }); assert.equal(pendingPage.status, 404);
    runs.push({ jobId: submitted.jobId, imageId: resultImage.imageId, annotatedKey: resultImage.annotatedKey, detections: result.predictions.detectionCount, duration: result.predictions.durationSeconds });
  }
  const saved = await json(await fetch(`${base}/api/quick-tests/${runs[0].jobId}`, { method: "PATCH", headers: { ...authHeaders, origin: base } })); assert.equal(saved.saved, true);
  const savedPage = await fetch(`${base}/results/${runs[0].jobId}`, { headers: authHeaders }); assert.equal(savedPage.status, 200);
  const savedHtml = await savedPage.text(); assert.ok(savedHtml.includes("Model predictions") && savedHtml.includes("detections"), "Saved result must render viewer data.");
  const isolated = new Database(tempDb);
  const secondConfig = JSON.parse((isolated.prepare("SELECT configurationJson FROM Job WHERE id = ?").get(runs[1].jobId) as { configurationJson: string }).configurationJson);
  assert.equal(secondConfig.saved, false); assert.equal(secondConfig.temporaryImageId, runs[1].imageId);
  const secondImage = isolated.prepare("SELECT storageKey FROM LibraryImage WHERE id = ?").get(runs[1].imageId) as { storageKey: string };
  const temporaryImageFile = path.join(tempStorage, "images", ...secondImage.storageKey.split("/"));
  assert.equal(await absent(temporaryImageFile), false);
  assert.equal(await absent(path.join(tempStorage, "analysis", runs[1].jobId)), false);
  assert.equal(await absent(path.join(tempStorage, "engine-jobs", runs[1].jobId)), false);
  isolated.prepare("UPDATE Job SET createdAt = ?, finishedAt = ? WHERE id = ?").run(new Date("2020-01-01T00:00:00.000Z").getTime(), new Date("2020-01-01T00:00:00.000Z").getTime(), runs[1].jobId);
  isolated.close();
  await new Promise((resolve) => setTimeout(resolve, 3000));
  process.env.DATABASE_URL = env.DATABASE_URL; process.env.STORAGE_ROOT = tempStorage;
  const { cleanupAbandonedQuickTests } = await import("../src/server/quick-test-cleanup");
  const { db } = await import("../src/server/db/client");
  verificationDb = db;
  const cleaned = await cleanupAbandonedQuickTests(); assert.equal(cleaned, 1);
  assert.equal(await db.job.findUnique({ where: { id: runs[1].jobId } }), null);
  assert.equal(await db.libraryImage.findUnique({ where: { id: runs[1].imageId } }), null);
  assert.ok(await db.job.findUnique({ where: { id: runs[0].jobId } }), "Saved result must survive cleanup.");
  assert.equal(await absent(temporaryImageFile), true);
  assert.equal(await absent(path.join(tempStorage, "analysis", runs[1].jobId)), true);
  assert.equal(await absent(path.join(tempStorage, "engine-jobs", runs[1].jobId)), true);
  assert.equal(await absent(path.join(tempStorage, "analysis", runs[0].jobId)), false);
  const copiedManifestPath = path.join(modelFolder, `${artifactFile}.manifest.json`);
  const copiedManifest = JSON.parse(await readFile(copiedManifestPath, "utf8"));
  copiedManifest.sha256 = "0".repeat(64); await writeFile(copiedManifestPath, JSON.stringify(copiedManifest));
  const blockedForm = new FormData(); blockedForm.set("modelId", model.id); blockedForm.set("confidence", "0.25"); blockedForm.set("iou", "0.7"); blockedForm.set("device", "cpu"); blockedForm.set("image", new File([await readFile(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test", samples[0]))], samples[0], { type: "image/jpeg" }));
  const blocked = await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { ...authHeaders, origin: base }, body: blockedForm }); assert.equal(blocked.status, 422);
  await db.$disconnect();
  console.log(JSON.stringify({ authenticated: true, untrustedOriginBlocked: true, invalidRequestBlocked: true, tamperedManifestBlocked: true, completedRuns: runs.length, detections: runs.map((run) => run.detections), durationsSeconds: runs.map((run) => run.duration), savedResultRendered: true, temporaryCleanup: cleaned, temporaryFilesRemoved: true, originalDatabaseUntouched: true }));
}

try { await main(); }
catch (error) { console.error(error instanceof Error ? error.message : "Verification failed."); console.error(logs.slice(-8).join("\n")); process.exitCode = 1; }
finally {
  await verificationDb?.$disconnect();
  for (const child of children) if (child.exitCode === null) child.kill();
  await Promise.all(children.map((child) => new Promise<void>((resolve) => { if (child.exitCode !== null) return resolve(); child.once("exit", () => resolve()); setTimeout(resolve, 5000); })));
  await safeCleanupTarget(tempDb, path.join(root, "prisma"));
  await safeCleanupTarget(tempStorage, path.join(root, "storage"));
  for (const target of [tempDb, `${tempDb}-journal`, `${tempDb}-wal`, `${tempDb}-shm`, tempStorage]) {
    for (let attempt = 0; attempt < 5; attempt++) { try { await rm(target, { recursive: target === tempStorage, force: true }); break; } catch (error) { if (attempt === 4) console.error(`Could not remove isolated verification path: ${target} (${error instanceof Error ? error.message : "unknown error"})`); else await new Promise((resolve) => setTimeout(resolve, 500)); } }
  }
}
