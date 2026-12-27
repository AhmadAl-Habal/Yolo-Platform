/** Authenticated HTTP management check against an isolated SQLite backup and storage root. */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { copyFile, link, mkdir, readFile, readdir, realpath, rm, stat } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import AdmZip from "adm-zip";
import { hashPassword } from "better-auth/crypto";

const root = process.cwd(), token = randomUUID().replaceAll("-", "");
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl?.startsWith("file:")) throw new Error("Local SQLite DATABASE_URL is required.");
const sourceDb = path.resolve(root, "prisma", sourceUrl.slice(5));
const tempDb = path.join(root, "prisma", `platform-management-verify-${token}.db`);
const tempStorage = path.join(root, "storage", `platform-management-verify-${token}`);
const sourceStorage = path.resolve(root, process.env.STORAGE_ROOT ?? "storage/files");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
let child: ChildProcess | null = null;
let engine: ChildProcess | null = null;
let logs = "";
async function freePort() { const server = createServer(); await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve)); const port = (server.address() as { port: number }).port; await new Promise<void>((resolve) => server.close(() => resolve())); return port; }
async function safeTarget(target: string, parent: string) { const resolvedParent = await realpath(parent), resolved = await realpath(target).catch(() => path.resolve(target)); const relative = path.relative(resolvedParent, resolved); if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Unsafe temporary cleanup target."); }
async function requestJson(base: string, url: string, cookie: string, init: RequestInit = {}) { const response = await fetch(`${base}${url}`, { ...init, headers: { cookie, ...(init.method && init.method !== "GET" ? { origin: base } : {}), ...(init.headers ?? {}) } }); const value = response.status === 204 ? null : await response.json().catch(() => null); return { response, value }; }
async function main() {
  const source = new Database(sourceDb, { readonly: true, fileMustExist: true });
  try { await source.backup(tempDb); } finally { source.close(); }
  const database = new Database(tempDb);
  const admin = database.prepare("SELECT id,email FROM User WHERE role='ADMIN' LIMIT 1").get() as { id: string; email: string } | undefined;
  const model = database.prepare("SELECT id,projectId,artifactKey FROM ModelRecord WHERE status='VALIDATED' AND artifactKey IS NOT NULL LIMIT 1").get() as { id: string; projectId: string; artifactKey: string } | undefined;
  const version = database.prepare("SELECT v.id,v.datasetId,d.name FROM DatasetVersion v JOIN Dataset d ON d.id=v.datasetId LIMIT 1").get() as { id: string; datasetId: string; name: string } | undefined;
  const image = database.prepare("SELECT id,projectId,fileName FROM LibraryImage LIMIT 1").get() as { id: string; projectId: string; fileName: string } | undefined;
  const job = database.prepare("SELECT id,name,state FROM Job WHERE type='TRAINING' LIMIT 1").get() as { id: string; name: string | null; state: string } | undefined;
  const objectClass = database.prepare("SELECT id,displayName FROM ObjectClass WHERE projectId=? LIMIT 1").get(model?.projectId ?? "") as { id: string; displayName: string } | undefined;
  assert.ok(admin && model && version && image && job && objectClass, "Existing sample records are required for the isolated check.");
  const password = `Verify-${randomUUID()}-Password`;
  database.prepare("DELETE FROM Session").run();
  database.prepare("UPDATE Account SET password=? WHERE userId=? AND providerId='credential'").run(await hashPassword(password), admin.id);
  database.close();
  const [projectId, fileName] = model.artifactKey.split("/");
  const sourceModel = path.join(sourceStorage, "models", projectId, fileName), modelDir = path.join(tempStorage, "models", projectId);
  await mkdir(modelDir, { recursive: true });
  await link(sourceModel, path.join(modelDir, fileName));
  await copyFile(`${sourceModel}.manifest.json`, path.join(modelDir, `${fileName}.manifest.json`));
  const port = await freePort(), enginePort = await freePort(), base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: root, windowsHide: true, env: { ...process.env, DATABASE_URL: `file:./${path.basename(tempDb)}`, STORAGE_ROOT: tempStorage, BETTER_AUTH_URL: base, AI_ENGINE_URL: `http://127.0.0.1:${enginePort}`, NODE_ENV: "production", ALLOW_INITIAL_ADMIN_CREATION: "false" }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [child.stdout, child.stderr]) stream?.on("data", (part) => { logs = `${logs}${String(part)}`.slice(-4000); });
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) { try { const response = await fetch(`${base}/sign-in`, { signal: AbortSignal.timeout(1500) }); if (response.ok) break; } catch { /* starting */ } await new Promise((resolve) => setTimeout(resolve, 500)); }
  assert.equal((await fetch(`${base}/sign-in`)).status, 200, "Web service must start.");
  assert.equal((await fetch(`${base}/api/projects`)).status, 401);
  const login = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ email: admin.email, password }) });
  assert.equal(login.status, 200, "Isolated administrator login must succeed.");
  const cookie = login.headers.getSetCookie().map((item) => item.split(";")[0]).join("; "); assert.ok(cookie);
  const blocked = await fetch(`${base}/api/models/${model.id}`, { method: "PATCH", headers: { cookie, origin: "http://untrusted.invalid", "content-type": "application/json" }, body: JSON.stringify({ description: "blocked" }) }); assert.equal(blocked.status, 403);
  const initial = await requestJson(base, `/api/projects/${projectId}`, cookie); assert.equal(initial.response.status, 200); assert.ok(initial.value.dependencies.models > 0);
  const projectDeletion = await requestJson(base, `/api/projects/${projectId}`, cookie, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: initial.value.name }) }); assert.equal(projectDeletion.response.status, 409);
  const create = await requestJson(base, "/api/projects", cookie, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Temporary management project", slug: `verify-${token}` }) }); assert.equal(create.response.status, 201, JSON.stringify(create.value));
  const emptyId = create.value.id as string;
  const editProject = await requestJson(base, `/api/projects/${emptyId}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Renamed temporary project" }) }); assert.equal(editProject.response.status, 200);
  const archiveProject = await requestJson(base, `/api/projects/${emptyId}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "ARCHIVED" }) }); assert.equal(archiveProject.value.status, "ARCHIVED");
  const restoreProject = await requestJson(base, `/api/projects/${emptyId}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "ACTIVE" }) }); assert.equal(restoreProject.value.status, "ACTIVE");
  const removeProject = await requestJson(base, `/api/projects/${emptyId}`, cookie, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: "Renamed temporary project" }) }); assert.equal(removeProject.response.status, 204);
  const editDataset = await requestJson(base, `/api/dataset-groups/${version.datasetId}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ description: "Isolated metadata check", license: "CC BY 4.0" }) }); assert.equal(editDataset.response.status, 200); assert.equal(editDataset.value.name, version.name);
  const existingVersion = await requestJson(base, `/api/datasets/${version.id}`, cookie); assert.equal(existingVersion.response.status, 200);
  const deleteVersion = await requestJson(base, `/api/datasets/${version.id}`, cookie, { method: "DELETE" }); assert.equal(deleteVersion.response.status, 409);
  const imageEdit = await requestJson(base, `/api/images/${image.id}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName: "Isolated image", archived: true }) }); assert.equal(imageEdit.response.status, 200); assert.equal(imageEdit.value.displayName, "Isolated image");
  const imageRestore = await requestJson(base, `/api/images/${image.id}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ archived: false }) }); assert.equal(imageRestore.response.status, 200);
  const jobEdit = await requestJson(base, `/api/jobs/${job.id}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Isolated history", archived: true }) }); assert.equal(jobEdit.response.status, 200); assert.equal(jobEdit.value.name, "Isolated history");
  const classEdit = await requestJson(base, `/api/classes/${objectClass.id}`, cookie, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: "Isolated display label", description: "Presentation only" }) }); assert.equal(classEdit.response.status, 200); assert.equal(classEdit.value.label, "Isolated display label");
  const weight = await fetch(`${base}/api/models/${model.id}/weights`, { headers: { cookie } }); assert.equal(weight.status, 200); assert.equal(Number(weight.headers.get("content-length")) > 0 || (await weight.arrayBuffer()).byteLength > 0, true);
  const exported = await fetch(`${base}/api/models/${model.id}/package`, { headers: { cookie } }); assert.equal(exported.status, 200); const bytes = Buffer.from(await exported.arrayBuffer());
  const form = new FormData(); form.set("projectId", projectId); form.set("archive", new File([bytes], "model.zip", { type: "application/zip" }));
  const imported = await fetch(`${base}/api/models/packages`, { method: "POST", headers: { cookie, origin: base }, body: form }); const importedValue = await imported.json(); assert.equal(imported.status, 201, JSON.stringify(importedValue)); assert.equal(importedValue.status, "REGISTERED");
  const python = path.join(root, "ai", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  engine = spawn(python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", String(enginePort)], { cwd: root, windowsHide: true, env: { ...process.env, STORAGE_ROOT: tempStorage, PYTHONPATH: path.join(root, "ai", "src"), PYTHONUTF8: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [engine.stdout, engine.stderr]) stream?.on("data", (part) => { logs = `${logs}${String(part)}`.slice(-4000); });
  const engineDeadline = Date.now() + 90_000;
  while (Date.now() < engineDeadline) { try { const response = await fetch(`http://127.0.0.1:${enginePort}/health`, { headers: { "x-localvision-token": process.env.AI_ENGINE_TOKEN ?? "" }, signal: AbortSignal.timeout(1500) }); if (response.ok) break; } catch { /* starting */ } await new Promise((resolve) => setTimeout(resolve, 500)); }
  const packageManifest = JSON.parse(new AdmZip(bytes).getEntry("package.json")!.getData().toString("utf8"));
  const validated = await requestJson(base, `/api/models/${importedValue.id}/validate`, cookie, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: importedValue.name, expectedSha256: packageManifest.artifacts.find((item: { path: string }) => item.path === "weights/model.pt").sha256 }) });
  assert.equal(validated.response.status, 200, JSON.stringify(validated.value)); assert.equal(validated.value.status, "VALIDATED");
  const inferenceSample = (await readdir(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test"))).find((name) => /\.jpe?g$/i.test(name)); assert.ok(inferenceSample);
  const quickForm = new FormData(); quickForm.set("modelId", importedValue.id); quickForm.set("confidence", "0.25"); quickForm.set("iou", "0.7"); quickForm.set("device", "cpu"); quickForm.set("image", new File([await readFile(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test", inferenceSample))], inferenceSample, { type: "image/jpeg" }));
  const quick = await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { cookie, origin: base }, body: quickForm }); const quickValue = await quick.json(); assert.equal(quick.status, 202, JSON.stringify(quickValue));
  let quickResult: Record<string, unknown> | null = null;
  const quickDeadline = Date.now() + 180_000;
  while (Date.now() < quickDeadline) { const result = await requestJson(base, `/api/quick-tests/${quickValue.jobId}`, cookie); assert.equal(result.response.status, 200); quickResult = result.value; if (["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(String(quickResult?.state))) break; await new Promise((resolve) => setTimeout(resolve, 1200)); }
  assert.equal(quickResult?.state, "COMPLETED", JSON.stringify(quickResult?.error));
  const samples = (await readdir(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test"))).filter((name) => /\.jpe?g$/i.test(name));
  let uploaded: { id: string; projectId: string; storageKey: string; fileName: string } | undefined;
  for (const sample of samples) {
    const upload = new FormData(); upload.set("kind", "images"); upload.set("images", new File([await readFile(path.join(sourceStorage, "datasets", "construction-ppe-v1", "images", "test", sample))], sample, { type: "image/jpeg" }));
    const result = await requestJson(base, `/api/projects/${projectId}/catalog`, cookie, { method: "POST", body: upload });
    assert.equal(result.response.status, 201, JSON.stringify(result.value));
    if (Array.isArray(result.value) && result.value.length) { uploaded = result.value[0]; break; }
  }
  assert.ok(uploaded, "A real test image must upload to isolated storage.");
  const file = path.join(tempStorage, "images", uploaded.projectId, uploaded.storageKey.split("/")[1]);
  assert.ok(await stat(file));
  const shared = new Database(tempDb);
  shared.prepare("UPDATE LibraryImage SET storageKey=? WHERE id=?").run(uploaded.storageKey, image.id);
  shared.close();
  const removedImage = await requestJson(base, `/api/images/${uploaded.id}`, cookie, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: uploaded.fileName }) }); assert.equal(removedImage.response.status, 204, JSON.stringify(removedImage.value));
  assert.ok(await stat(file), "Deleting one image row must retain a file referenced by another row.");
  const status = await fetch(`${base}/system-status`, { headers: { cookie } }); assert.equal(status.status, 200);
  console.log(JSON.stringify({ authenticated: true, unauthorizedBlocked: true, untrustedOriginBlocked: true, populatedProjectDeleteBlocked: true, emptyProjectLifecycle: true, datasetMetadataAndDeleteGuard: true, classPresentationOnly: true, imageArchiveRestore: true, sharedImageFileProtected: true, historicalJobRenameArchive: true, trustedPackageExport: true, packageImportUnverified: true, explicitTrustValidation: true, importedModelCpuInference: true, inferenceDetections: (quickResult?.predictions as { detectionCount?: number } | undefined)?.detectionCount ?? null, systemStatusRendered: true, ownerDatabaseUntouched: true }));
}

try { await main(); }
catch (error) { console.error(error instanceof Error ? error.stack : String(error)); console.error(logs.slice(-1500)); process.exitCode = 1; }
finally {
  const running = child as ChildProcess | null;
  if (running && running.exitCode === null) running.kill();
  if (running) await new Promise<void>((resolve) => { if (running.exitCode !== null) return resolve(); running.once("exit", () => resolve()); setTimeout(resolve, 5000); });
  const worker = engine as ChildProcess | null;
  if (worker && worker.exitCode === null) worker.kill();
  if (worker) await new Promise<void>((resolve) => { if (worker.exitCode !== null) return resolve(); worker.once("exit", () => resolve()); setTimeout(resolve, 5000); });
  for (const target of [tempDb, `${tempDb}-wal`, `${tempDb}-shm`, tempStorage]) {
    try { await safeTarget(target, path.dirname(target)); if (await stat(target).catch(() => null)) await rm(target, { recursive: target === tempStorage, force: true }); }
    catch (error) { console.error(`Temporary verification cleanup pending: ${target} (${error instanceof Error ? error.message : "unknown error"})`); }
  }
}
