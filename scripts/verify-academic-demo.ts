/** Isolated authenticated demo verification. The ignored clone is retained for inspection. */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { copyFile, link, mkdir, readFile, stat, symlink } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { hashPassword } from "better-auth/crypto";

const root = process.cwd();
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl?.startsWith("file:")) throw new Error("A local SQLite source database is required.");
const sourceDb = path.resolve(root, "prisma", sourceUrl.slice(5));
const sourceStorage = path.resolve(root, process.env.STORAGE_ROOT ?? "storage/files");
const token = randomUUID().replaceAll("-", "");
const dbName = `demo-verify-${token}.db`;
const cloneDb = path.join(root, "prisma", dbName);
const cloneStorage = path.join(root, "storage", `demo-verify-${token}`);
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const python = path.join(root, "ai", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const children: ChildProcess[] = [];
const logs: string[] = [];
async function freePort() { const server = createServer(); await new Promise<void>((done) => server.listen(0, "127.0.0.1", done)); const value = (server.address() as { port: number }).port; await new Promise<void>((done) => server.close(() => done())); return value; }
function child(label: string, command: string, args: string[], env: NodeJS.ProcessEnv) {
  const process = spawn(command, args, { cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); children.push(process);
  for (const stream of [process.stdout, process.stderr]) stream?.on("data", (part) => { logs.push(`${label}: ${String(part).slice(-500)}`); if (logs.length > 40) logs.shift(); });
  return process;
}
async function runSetup(env: NodeJS.ProcessEnv) {
  const process = child("setup", processExec, [tsxCli, path.join(root, "scripts", "setup-academic-demo.ts"), "--apply"], env);
  let output = ""; process.stdout?.on("data", (part) => { output += String(part); });
  const code = await new Promise<number | null>((done) => process.once("exit", done));
  assert.equal(code, 0, output + logs.slice(-5).join("\n"));
  const rows = output.trim().split(/\r?\n/);
  return JSON.parse(rows.at(-1) ?? "{}") as { projectId: string; datasetVersionId: string; modelId: string; imageIds: string[] };
}
const processExec = process.execPath;
async function ready(url: string, headers: HeadersInit = {}) { const deadline = Date.now() + 120000; while (Date.now() < deadline) { try { const response = await fetch(url, { headers, signal: AbortSignal.timeout(2500) }); if (response.status < 500) return; } catch { /* startup */ } await new Promise((done) => setTimeout(done, 800)); } throw new Error(`Service did not start: ${url}`); }
async function body(response: Response) { const value = await response.json(); if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(value)}`); return value; }
let prisma: import("@prisma/client").PrismaClient | null = null;
try {
  assert.equal((await stat(sourceDb)).isFile(), true);
  const source = new Database(sourceDb, { readonly: true, fileMustExist: true }); try { await source.backup(cloneDb); } finally { source.close(); }
  const checked = new Database(cloneDb, { readonly: true, fileMustExist: true }); assert.equal(checked.pragma("quick_check", { simple: true }), "ok"); checked.close();
  process.env.DATABASE_URL = `file:./${dbName}`;
  process.env.STORAGE_ROOT = cloneStorage;
  const env = { ...process.env };
  const { PrismaClient } = await import("@prisma/client"); prisma = new PrismaClient();
  const original = await prisma.modelRecord.findFirst({ where: { status: "VALIDATED", artifactKey: { not: null }, notes: { contains: "yolo11n-20261220T010343Z-a5f66c2a" } } });
  assert.ok(original?.artifactKey);
  const dataset = await prisma.datasetVersion.findUnique({ where: { id: original.datasetVersionId ?? "" } }); assert.ok(dataset);
  const runKey = "yolo11n-20261220T010343Z-a5f66c2a";
  await mkdir(path.join(cloneStorage, "datasets"), { recursive: true });
  await mkdir(path.join(cloneStorage, "runs"), { recursive: true });
  await symlink(path.join(sourceStorage, "datasets", dataset.storageKey), path.join(cloneStorage, "datasets", dataset.storageKey), process.platform === "win32" ? "junction" : "dir");
  await symlink(path.join(sourceStorage, "runs", runKey), path.join(cloneStorage, "runs", runKey), process.platform === "win32" ? "junction" : "dir");
  const modelName = path.basename(original.artifactKey);
  const modelSource = path.join(sourceStorage, "models", original.projectId, modelName);
  const sourceModelDir = path.join(cloneStorage, "models", original.projectId);
  await mkdir(sourceModelDir, { recursive: true });
  await link(modelSource, path.join(sourceModelDir, modelName));
  await copyFile(`${modelSource}.manifest.json`, path.join(sourceModelDir, `${modelName}.manifest.json`));
  const first = await runSetup(env), second = await runSetup(env);
  assert.deepEqual(second, first, "Repeated setup must reuse the same records.");
  assert.equal(await prisma.project.count({ where: { slug: "construction-ppe-academic-demo" } }), 1);
  assert.equal(await prisma.modelRecord.count({ where: { projectId: first.projectId } }), 1);
  assert.equal(await prisma.dataset.count({ where: { projectId: first.projectId } }), 1);
  assert.equal(await prisma.knowledgeEntry.count({ where: { projectId: first.projectId } }), 13);
  assert.equal(await prisma.classKnowledgeAssociation.count({ where: { projectId: first.projectId } }), 12);
  assert.equal(await prisma.libraryImage.count({ where: { projectId: first.projectId } }), 2);
  const demoModel = await prisma.modelRecord.findUnique({ where: { id: first.modelId } }); assert.ok(demoModel);
  const { verifyTrustedModel } = await import("../src/server/models/readiness");
  assert.equal((await verifyTrustedModel(demoModel)).ready, true);
  const webPort = await freePort(), enginePort = await freePort();
  const base = `http://127.0.0.1:${webPort}`;
  const serviceEnv: NodeJS.ProcessEnv = { ...env, BETTER_AUTH_URL: base, AI_ENGINE_URL: `http://127.0.0.1:${enginePort}`, NODE_ENV: "production", ALLOW_INITIAL_ADMIN_CREATION: "false" };
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } }); assert.ok(admin);
  const password = `Demo-Verify-${randomUUID()}`;
  await prisma.session.deleteMany();
  await prisma.account.updateMany({ where: { userId: admin.id, providerId: "credential" }, data: { password: await hashPassword(password) } });
  child("engine", python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", String(enginePort)], { ...serviceEnv, PYTHONPATH: path.join(root, "ai", "src"), PYTHONUTF8: "1" });
  child("web", processExec, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(webPort)], serviceEnv);
  await ready(`${base}/sign-in`); await ready(`${serviceEnv.AI_ENGINE_URL}/health`, { "x-localvision-token": process.env.AI_ENGINE_TOKEN ?? "" });
  assert.equal((await fetch(`${base}/api/datasets/${first.datasetVersionId}/explorer?split=test`)).status, 401);
  const login = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", origin: base }, body: JSON.stringify({ email: admin.email, password }) });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie().map((part) => part.split(";")[0]).join("; "); assert.ok(cookie);
  const headers = { cookie, origin: base, "Content-Type": "application/json" };
  const blocked = await fetch(`${base}/api/jobs`, { method: "POST", headers: { ...headers, origin: "http://untrusted.invalid" }, body: "{}" }); assert.equal(blocked.status, 403);
  const projectPage = await fetch(`${base}/projects/${first.projectId}`, { headers: { cookie } }); assert.equal(projectPage.status, 200); const projectHtml = await projectPage.text(); assert.ok(projectHtml.includes("Construction PPE Academic Demo") && projectHtml.includes("Held-out test"));
  const explored = await body(await fetch(`${base}/api/datasets/${first.datasetVersionId}/explorer?split=test`, { headers: { cookie } })); assert.ok(explored.images?.length > 0);
  const evaluationPage = await fetch(`${base}/evaluation?modelId=${first.modelId}`, { headers: { cookie } }); assert.equal(evaluationPage.status, 200); assert.ok((await evaluationPage.text()).includes("Construction PPE YOLO11n"));
  const imageFiles = ["source-00f1fbfd9c8193a3c5a071512cf8c0a7.jpg", "source-23d79ca5bf1c6544231641a70af3f37d.jpg"];
  const samples = [] as Array<{ jobId: string; imageId: string; detections: Array<{ className: string; boxPixelsXYXY: number[] }>; knowledge: { links: Record<string, { status: string; recordName: string }> } }>;
  for (const [index, file] of imageFiles.entries()) {
    const bytes = await readFile(path.join(sourceStorage, "datasets", dataset.storageKey, "images", "test", file));
    const form = new FormData(); form.set("modelId", first.modelId); form.set("confidence", "0.25"); form.set("iou", "0.7"); form.set("device", "cpu"); form.set("image", new File([bytes], file, { type: "image/jpeg" }));
    const submitted = await body(await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { cookie, origin: base }, body: form })) as { jobId: string };
    let result: { state: string; error?: string; predictions?: { images: Array<{ imageId: string; detections: Array<{ className: string; boxPixelsXYXY: number[] }> }> }; knowledge?: { links: Record<string, { status: string; recordName: string }> } } | null = null;
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) { result = await body(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } })); if (["COMPLETED", "FAILED", "INTERRUPTED"].includes(result!.state)) break; await new Promise((done) => setTimeout(done, 1200)); }
    assert.equal(result?.state, "COMPLETED", result?.error ?? "Inference did not complete.");
    const image = result.predictions?.images[0]; assert.ok(image?.detections.length);
    assert.ok(image.detections.every((item) => item.boxPixelsXYXY.length === 4 && item.boxPixelsXYXY.every(Number.isFinite)));
    assert.ok(result.knowledge?.links["0:1"]?.recordName?.startsWith("Demo class"));
    samples.push({ jobId: submitted.jobId, imageId: image.imageId, detections: image.detections, knowledge: result.knowledge! });
    if (index === 0) {
      assert.equal(await prisma.knowledgeDetectionLink.count({ where: { jobId: submitted.jobId } }), 0);
      const saved = await body(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { method: "PATCH", headers, body: JSON.stringify({ manualLinks: [] }) })); assert.equal(saved.saved, true);
      const reopened = await body(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } })); assert.equal(reopened.knowledge.links["0:1"].historical, true);
      const resultPage = await fetch(`${base}/results/${submitted.jobId}`, { headers: { cookie } }); assert.equal(resultPage.status, 200); const html = await resultPage.text(); assert.ok(html.includes("Export JSON") && html.includes("Export CSV"));
    }
  }
  const forklift = samples[1].detections.findIndex((item) => item.className === "forklift"); assert.ok(forklift >= 0);
  const fictional = await prisma.knowledgeEntry.findFirst({ where: { projectId: first.projectId, identifierKey: "demo-forklift-001" } }); assert.ok(fictional);
  const match = await body(await fetch(`${base}/api/knowledge/links`, { method: "POST", headers, body: JSON.stringify({ jobId: samples[1].jobId, imageId: samples[1].imageId, detectionIndex: forklift, identifier: "DEMO-FORKLIFT-001" }) }));
  assert.equal(match.previewOnly, true); assert.equal(match.link.recordId, fictional.id);
  const savedSecond = await body(await fetch(`${base}/api/quick-tests/${samples[1].jobId}`, { method: "PATCH", headers, body: JSON.stringify({ manualLinks: [{ imageId: samples[1].imageId, detectionIndex: forklift, identifier: "DEMO-FORKLIFT-001" }] }) })); assert.equal(savedSecond.saved, true);
  const linked = await prisma.knowledgeDetectionLink.findFirst({ where: { jobId: samples[1].jobId, imageId: samples[1].imageId, detectionIndex: forklift } }); assert.equal(linked?.method, "identifier"); assert.ok(linked?.recordSnapshotJson?.includes("Fictional inventory"));
  await prisma.knowledgeEntry.update({ where: { id: fictional.id }, data: { name: "Updated fictional demo record" } });
  const historical = await body(await fetch(`${base}/api/quick-tests/${samples[1].jobId}`, { headers: { cookie } })); assert.equal(historical.knowledge.links[`0:${forklift + 1}`].recordName, fictional.name);
  const batch = await body(await fetch(`${base}/api/jobs`, { method: "POST", headers, body: JSON.stringify({ projectId: first.projectId, type: "ANALYSIS", modelId: first.modelId, imageIds: first.imageIds, configuration: { confidence: 0.25, iou: 0.7, device: "cpu" } }) })) as { id: string };
  let batchState = ""; const batchDeadline = Date.now() + 180000;
  while (Date.now() < batchDeadline) { const status = await body(await fetch(`${base}/api/jobs/${batch.id}`, { headers: { cookie } })); batchState = status.state; if (["COMPLETED", "FAILED", "INTERRUPTED"].includes(batchState)) break; await new Promise((done) => setTimeout(done, 1200)); }
  assert.equal(batchState, "COMPLETED");
  const batchPage = await fetch(`${base}/results/${batch.id}`, { headers: { cookie } }); assert.equal(batchPage.status, 200); assert.ok((await batchPage.text()).includes("Export JSON"));
  console.log(JSON.stringify({ cloneDb, cloneStorage, demoProjectId: first.projectId, setupIdempotent: true, testSplitBrowsable: true, evaluationPage: true, quickTestDetections: samples.map((item) => item.detections.length), batchCompleted: true, classLinks: true, manualIdentifier: true, historicalSnapshot: true, exportControls: true, unauthenticatedBlocked: true, untrustedOriginBlocked: true }));
} catch (error) { console.error(error instanceof Error ? error.stack ?? error.message : "Verification failed."); console.error(logs.slice(-8).join("\n")); process.exitCode = 1; }
finally { await prisma?.$disconnect(); for (const running of children) if (running.exitCode === null) running.kill(); await Promise.all(children.map((running) => new Promise<void>((done) => { if (running.exitCode !== null) return done(); running.once("exit", () => done()); setTimeout(done, 5000); }))); }
