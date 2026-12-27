/** Isolated authenticated real-inference verification. Keeps its ignored clone for review. */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { copyFile, link, mkdir, readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { hashPassword } from "better-auth/crypto";

const root = process.cwd();
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl?.startsWith("file:")) throw new Error("Persistent SQLite database required.");
const sourceDb = path.resolve(root, "prisma", sourceUrl.slice(5));
const token = randomUUID().replaceAll("-", "");
const tempName = `knowledge-verify-${token}.db`, tempDb = path.join(root, "prisma", tempName);
const tempStorage = path.join(root, "storage", `knowledge-verify-${token}`);
const sourceStorage = path.resolve(root, process.env.STORAGE_ROOT ?? "storage/files");
const python = path.join(root, "ai", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const children: ChildProcess[] = []; const logs: string[] = [];
async function port() { const server = createServer(); await new Promise<void>((done) => server.listen(0, "127.0.0.1", done)); const value = (server.address() as { port: number }).port; await new Promise<void>((done) => server.close(() => done())); return value; }
function start(label: string, command: string, args: string[], env: NodeJS.ProcessEnv) { const child = spawn(command, args, { cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); children.push(child); for (const stream of [child.stdout, child.stderr]) stream?.on("data", (part) => { logs.push(`${label}: ${String(part).slice(-500)}`); if (logs.length > 30) logs.shift(); }); }
async function ready(url: string, headers: HeadersInit = {}) { const deadline = Date.now() + 120000; while (Date.now() < deadline) { try { const response = await fetch(url, { headers, signal: AbortSignal.timeout(2000) }); if (response.status < 500) return; } catch { /* starting */ } await new Promise((done) => setTimeout(done, 800)); } throw new Error(`Service did not start: ${url}`); }
async function json(response: Response) { const body = await response.json(); if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`); return body; }
let prisma: import("@prisma/client").PrismaClient | null = null;
try {
  assert.equal((await stat(sourceDb)).isFile(), true);
  const source = new Database(sourceDb, { readonly: true, fileMustExist: true }); try { await source.backup(tempDb); } finally { source.close(); }
  const copied = new Database(tempDb, { readonly: true, fileMustExist: true }); assert.equal(copied.pragma("quick_check", { simple: true }), "ok"); copied.close();
  const webPort = await port(), enginePort = await port(), base = `http://127.0.0.1:${webPort}`;
  process.env.DATABASE_URL = `file:./${tempName}`; process.env.STORAGE_ROOT = tempStorage;
  const env: NodeJS.ProcessEnv = { ...process.env, BETTER_AUTH_URL: base, AI_ENGINE_URL: `http://127.0.0.1:${enginePort}`, NODE_ENV: "production", ALLOW_INITIAL_ADMIN_CREATION: "false" };
  const { PrismaClient } = await import("@prisma/client"); prisma = new PrismaClient();
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } }); assert.ok(admin);
  const password = `Verify-${randomUUID()}-Secret`;
  await prisma.session.deleteMany();
  await prisma.account.updateMany({ where: { userId: admin.id, providerId: "credential" }, data: { password: await hashPassword(password) } });
  const original = await prisma.modelRecord.findFirst({ where: { status: "VALIDATED", artifactKey: { not: null }, classMappingJson: { contains: "helmet" } } }); assert.ok(original?.artifactKey);
  const mapping = JSON.parse(original.classMappingJson) as Array<{ index: number; name: string }>;
  const demo = await prisma.project.create({ data: { name: "Knowledge Verification (isolated)", slug: `knowledge-verify-${token}` } });
  const modelFile = path.basename(original.artifactKey);
  const model = await prisma.modelRecord.create({ data: { projectId: demo.id, name: "Trusted PPE verification model", version: "1", architecture: original.architecture, framework: original.framework, format: original.format, status: original.status, artifactKey: `${demo.id}/${modelFile}`, classMappingJson: original.classMappingJson } });
  const classes = await Promise.all(mapping.map((item) => prisma!.objectClass.create({ data: { projectId: demo.id, stableKey: randomUUID(), displayName: item.name } })));
  const modelDir = path.join(tempStorage, "models", demo.id); await mkdir(modelDir, { recursive: true });
  const sourceModel = path.join(sourceStorage, "models", ...original.artifactKey.split("/"));
  await link(sourceModel, path.join(modelDir, modelFile)); await copyFile(`${sourceModel}.manifest.json`, path.join(modelDir, `${modelFile}.manifest.json`));
  start("engine", python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", String(enginePort)], { ...env, PYTHONPATH: path.join(root, "ai", "src"), PYTHONUTF8: "1" });
  start("web", process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(webPort)], env);
  await ready(`${base}/sign-in`); await ready(`${env.AI_ENGINE_URL}/health`, { "x-localvision-token": process.env.AI_ENGINE_TOKEN ?? "" });
  assert.equal((await fetch(`${base}/api/projects/${demo.id}/knowledge`)).status, 401);
  const loginResponse = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", origin: base }, body: JSON.stringify({ email: admin.email, password }) });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.getSetCookie().map((part) => part.split(";")[0]).join("; "); assert.ok(cookie);
  const headers = { cookie, origin: base, "Content-Type": "application/json" };
  async function post(url: string, body: unknown) { return json(await fetch(`${base}${url}`, { method: "POST", headers, body: JSON.stringify(body) })); }
  const blocked = await fetch(`${base}/api/projects/${demo.id}/knowledge`, { method: "POST", headers: { ...headers, origin: "http://untrusted.invalid" }, body: "{}" }); assert.equal(blocked.status, 403);
  const field = await post(`/api/projects/${demo.id}/knowledge`, { action: "field.create", key: "common_use", label: "Common use", type: "TEXT", required: true, visibleInInspector: true }); assert.ok(field.id);
  const record = await post(`/api/projects/${demo.id}/knowledge`, { action: "record.create", name: "PPE category reference", description: "General information; no individual identity.", identifier: "FICTIONAL-PPE-001", values: { common_use: "Safety equipment" } }); assert.ok(record.id);
  for (const cls of classes) await post(`/api/projects/${demo.id}/knowledge`, { action: "association.set", classId: cls.id, recordId: record.id });
  const foreign = await prisma.knowledgeEntry.create({ data: { projectId: original.projectId, name: "Foreign test record", valuesJson: "{}" } });
  const crossProject = await fetch(`${base}/api/projects/${demo.id}/knowledge`, { method: "POST", headers, body: JSON.stringify({ action: "association.set", classId: classes[0].id, recordId: foreign.id }) }); assert.equal(crossProject.status, 400);
  const samples = (await readdir(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test"))).filter((name) => /\.jpe?g$/i.test(name)).slice(0, 8); assert.ok(samples.length);
  let selected: { jobId: string; imageId: string; detectionIndex: number; className: string; knowledge: { links: Record<string, { status: string; recordName: string }> } } | null = null;
  for (const sample of samples) {
    const bytes = await readFile(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test", sample));
    const form = new FormData(); form.set("modelId", model.id); form.set("confidence", "0.25"); form.set("iou", "0.7"); form.set("device", "cpu"); form.set("image", new File([bytes], sample, { type: "image/jpeg" }));
    const submitted = await json(await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { cookie, origin: base }, body: form })) as { jobId: string };
    let result: { state: string; error?: string; predictions?: { images: Array<{ imageId: string; detections: Array<{ className: string }> }> }; knowledge?: { links: Record<string, { status: string; recordName: string }> } } | null = null;
    const deadline = Date.now() + 180000;
    while (Date.now() < deadline) { result = await json(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } })); if (["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result!.state)) break; await new Promise((done) => setTimeout(done, 1200)); }
    assert.equal(result?.state, "COMPLETED", result?.error ?? "Inference did not finish.");
    if (result.predictions?.images[0]?.detections.length) { const image = result.predictions.images[0]; selected = { jobId: submitted.jobId, imageId: image.imageId, detectionIndex: 0, className: image.detections[0].className, knowledge: result.knowledge! }; break; }
  }
  assert.ok(selected, "No detections in the sampled held-out images.");
  assert.equal(selected.knowledge.links["0:1"].status, "matched"); assert.equal(selected.knowledge.links["0:1"].recordName, record.name);
  assert.equal(await prisma.knowledgeDetectionLink.count({ where: { jobId: selected.jobId } }), 0, "Temporary Quick Test must not persist detection links.");
  assert.equal(await prisma.modelKnowledgeClassMap.count({ where: { modelId: model.id } }), 0, "Temporary Quick Test must not persist class bindings.");
  const temporaryMatch = await post("/api/knowledge/links", { jobId: selected.jobId, imageId: selected.imageId, detectionIndex: 0, identifier: "FICTIONAL-PPE-001" }); assert.equal(temporaryMatch.previewOnly, true);
  assert.equal(await prisma.knowledgeDetectionLink.count({ where: { jobId: selected.jobId } }), 0);
  const saved = await json(await fetch(`${base}/api/quick-tests/${selected.jobId}`, { method: "PATCH", headers, body: JSON.stringify({ manualLinks: [] }) })); assert.equal(saved.saved, true);
  assert.ok(await prisma.modelKnowledgeClassMap.count({ where: { modelId: model.id } }));
  const page = await fetch(`${base}/results/${selected.jobId}`, { headers: { cookie } }); assert.equal(page.status, 200); assert.ok((await page.text()).includes("PPE category reference"));
  const first = await prisma.knowledgeDetectionLink.findFirst({ where: { jobId: selected.jobId, imageId: selected.imageId, detectionIndex: 0 } }); assert.equal(first?.method, "class"); assert.ok(first?.recordSnapshotJson?.includes("Safety equipment"));
  const manual = await post("/api/knowledge/links", { jobId: selected.jobId, imageId: selected.imageId, detectionIndex: 0, identifier: "fictional-ppe-001" }); assert.equal(manual.link.status, "matched"); assert.equal(manual.link.method, "identifier");
  await post(`/api/projects/${demo.id}/knowledge`, { action: "record.update", id: record.id, name: "Changed current record", identifier: "FICTIONAL-PPE-001", values: { common_use: "Updated information" } });
  const history = await json(await fetch(`${base}/api/quick-tests/${selected.jobId}`, { headers: { cookie } })); assert.equal(history.knowledge.links["0:1"].recordName, "PPE category reference"); assert.equal(history.knowledge.links["0:1"].values.common_use, "Safety equipment");
  const duplicate = await fetch(`${base}/api/projects/${demo.id}/knowledge`, { method: "POST", headers, body: JSON.stringify({ action: "record.create", name: "Duplicate", identifier: "fictional-ppe-001", values: { common_use: "Other" } }) }); assert.equal(duplicate.status, 400);
  const preview = await post(`/api/projects/${demo.id}/knowledge`, { action: "csv.preview", csv: "name,identifier,common_use\nExample,FICTIONAL-PPE-001,Test\n", mapping: { name: "name", identifier: "identifier", common_use: "common_use" } }); assert.equal(preview.invalidCount, 1);
  const beforeImport = await prisma.knowledgeEntry.count({ where: { projectId: demo.id } });
  const invalidImport = await fetch(`${base}/api/projects/${demo.id}/knowledge`, { method: "POST", headers, body: JSON.stringify({ action: "csv.import", csv: "name,identifier,common_use\nExample,FICTIONAL-PPE-001,Test\n", mapping: { name: "name", identifier: "identifier", common_use: "common_use" } }) }); assert.equal(invalidImport.status, 422);
  assert.equal(await prisma.knowledgeEntry.count({ where: { projectId: demo.id } }), beforeImport);
  const imported = await post(`/api/projects/${demo.id}/knowledge`, { action: "csv.import", csv: 'name,identifier,common_use\n"رافعة","FICTIONAL-2","=SUM(1,2)"\n', mapping: { name: "name", identifier: "identifier", common_use: "common_use" } }); assert.equal(imported.created, 1);
  const exportResponse = await fetch(`${base}/api/projects/${demo.id}/knowledge?format=csv`, { headers: { cookie } }); assert.equal(exportResponse.status, 200); assert.ok((await exportResponse.text()).includes("Changed current record"));
  const exportText = await (await fetch(`${base}/api/projects/${demo.id}/knowledge?format=csv`, { headers: { cookie } })).text(); assert.ok(exportText.includes("'=SUM(1,2)"));
  await post(`/api/projects/${demo.id}/knowledge`, { action: "record.archive", id: record.id });
  const archivedHistory = await json(await fetch(`${base}/api/quick-tests/${selected.jobId}`, { headers: { cookie } })); assert.equal(archivedHistory.knowledge.links["0:1"].recordName, "PPE category reference");
  console.log(JSON.stringify({ isolatedDatabase: tempDb, isolatedStorage: tempStorage, authenticated: true, untrustedOriginBlocked: true, crossProjectBlocked: true, realInference: true, detectedClass: selected.className, classLink: true, temporaryLinkNotPersisted: true, savedSnapshot: true, manualIdentifierMatch: true, historyPreservedAfterEditAndArchive: true, duplicateBlocked: true, csvPreviewAndAtomicImport: true, csvFormulaEscaped: true }));
} catch (error) { console.error(error instanceof Error ? error.message : "Verification failed."); console.error(logs.slice(-6).join("\n")); process.exitCode = 1; }
finally { await prisma?.$disconnect(); for (const child of children) if (child.exitCode === null) child.kill(); await Promise.all(children.map((child) => new Promise<void>((done) => { if (child.exitCode !== null) return done(); child.once("exit", () => done()); setTimeout(done, 5000); }))); }
