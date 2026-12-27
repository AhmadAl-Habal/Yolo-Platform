/** Real Santu inference against a disposable cloned database and fictional record. */
import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";

if (process.env.DATABASE_URL !== "file:./vehicle-registration-isolated-20261224.db") throw new Error("This check must use the isolated registration database.");
const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
const root = process.cwd();
const portServer = createServer();
await new Promise<void>((resolve) => portServer.listen(0, "127.0.0.1", resolve));
const port = (portServer.address() as { port: number }).port;
await new Promise<void>((resolve) => portServer.close(() => resolve()));
const base = `http://127.0.0.1:${port}`;
const env: NodeJS.ProcessEnv = { ...process.env, BETTER_AUTH_URL: base, AI_ENGINE_URL: "http://127.0.0.1:8000", NODE_ENV: "production" };
const logs: string[] = [];
let web: ChildProcess | null = null;
function start() {
  const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  web = child;
  for (const stream of [child.stdout, child.stderr]) stream?.on("data", (data) => { logs.push(String(data)); if (logs.length > 20) logs.shift(); });
}
async function ready() {
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${base}/sign-in`, { signal: AbortSignal.timeout(1500) })).ok) return; } catch { /* starting */ } await new Promise((resolve) => setTimeout(resolve, 500)); }
  throw new Error("Isolated web service did not start.");
}
async function stop() {
  if (!web || web.exitCode !== null) return;
  const child = web; await new Promise<void>((resolve) => { child.once("exit", () => resolve()); child.kill(); }); web = null;
}
async function responseJson(response: Response) { const body = await response.json(); if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`); return body; }

try {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } }); assert.ok(admin);
  const password = `Fixture-${randomUUID()}-Aa1!`;
  await prisma.session.deleteMany({ where: { userId: admin.id } });
  await prisma.account.updateMany({ where: { userId: admin.id, providerId: "credential" }, data: { password: await hashPassword(password) } });
  const project = await prisma.project.findUniqueOrThrow({ where: { slug: "vehicle-plate-comparison-test" } });
  const model = await prisma.modelRecord.findUniqueOrThrow({ where: { id: "vehicle-plate-comparison-test-santu-model" } });
  const identifier = "GLENIE";
  await prisma.knowledgeField.upsert({ where: { projectId_key: { projectId: project.id, key: "fictional_owner" } }, create: { projectId: project.id, key: "fictional_owner", label: "Fictional owner", type: "TEXT", visibleInInspector: true }, update: {} });
  await prisma.knowledgeEntry.upsert({ where: { projectId_identifierKey: { projectId: project.id, identifierKey: identifier.toLowerCase() } }, create: { projectId: project.id, name: "Fictional demonstration vehicle", identifier, identifierKey: identifier.toLowerCase(), valuesJson: JSON.stringify({ fictional_owner: "Fictional owner" }) }, update: {} });
  start(); await ready();
  const login = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ email: admin.email, password }) });
  assert.equal(login.status, 200); const cookie = login.headers.getSetCookie().map((item) => item.split(";")[0]).join("; "); assert.ok(cookie);
  const imageName = "b9f5b9acf1777acf_jpg.rf.e8e6e7301343e99572bea7c21dd46688.jpg";
  const image = await readFile(path.join(root, "storage/files/datasets/vehicle-comparison/santu.extracting/test/images", imageName));
  const form = new FormData(); form.set("modelId", model.id); form.set("image", new File([image], imageName, { type: "image/jpeg" })); form.set("confidence", "0.25"); form.set("iou", "0.7"); form.set("device", "cpu"); form.set("identifierConfig", JSON.stringify({ plateClasses: ["license-plate"], vehicleClasses: ["vehicle"] }));
  const submitted = await responseJson(await fetch(`${base}/api/quick-tests`, { method: "POST", headers: { cookie, origin: base }, body: form }));
  let result;
  for (let i = 0; i < 120; i++) { result = await responseJson(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } })); if (["COMPLETED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(result.state)) break; await new Promise((resolve) => setTimeout(resolve, 1000)); }
  assert.equal(result?.state, "COMPLETED", result?.error ?? "Timed out");
  const item = result.predictions.images[0], observation = item.identifierObservations.find((entry: { ocr: { text: string } }) => entry.ocr.text.toUpperCase().includes(identifier));
  assert.ok(observation, "OCR did not produce the visually checked candidate.");
  assert.equal(observation.association.status, "associated");
  const prediction = item.detections[observation.detectionIndex];
  const linkRequest = { jobId: submitted.jobId, imageId: item.imageId, detectionIndex: observation.detectionIndex, identifier };
  const headers = { cookie, origin: base, "content-type": "application/json" };
  const preview = await responseJson(await fetch(`${base}/api/knowledge/links`, { method: "POST", headers, body: JSON.stringify(linkRequest) }));
  assert.equal(preview.previewOnly, true); assert.equal(preview.link.recordName, "Fictional demonstration vehicle");
  await responseJson(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { method: "PATCH", headers, body: JSON.stringify({ manualLinks: [{ imageId: item.imageId, detectionIndex: observation.detectionIndex, identifier }] }) }));
  const saved = await responseJson(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } }));
  assert.equal(saved.saved, true); assert.equal(saved.knowledge.links[`0:${observation.detectionIndex + 1}`].recordName, "Fictional demonstration vehicle");
  await stop(); start(); await ready();
  const reopened = await responseJson(await fetch(`${base}/api/quick-tests/${submitted.jobId}`, { headers: { cookie } }));
  assert.equal(reopened.saved, true); assert.equal(reopened.knowledge.links[`0:${observation.detectionIndex + 1}`].recordName, "Fictional demonstration vehicle");
  const page = await fetch(`${base}/results/${submitted.jobId}`, { headers: { cookie } }); assert.equal(page.status, 200);
  console.log(JSON.stringify({ isolatedProject: project.id, jobId: submitted.jobId, image: imageName, detectionConfidence: prediction.confidence, ocr: observation.ocr, association: observation.association, automaticLookupStatus: result.knowledge.links[`0:${observation.detectionIndex + 1}`]?.status, manualCorrection: identifier, fictionalRecordMatched: true, savedAndReopenedAfterWebRestart: true }));
} catch (error) { console.error(error); console.error(logs.slice(-6).join("\n")); process.exitCode = 1; }
finally { await stop(); await prisma.$disconnect(); }
