import "dotenv/config";
import { spawn } from "node:child_process";
import path from "node:path";
import { engineRuntime } from "./engine-python.mjs";
import { validateLocalWebOrigin } from "./local-origin.mjs";

const root = process.cwd();
if (!process.env.AI_ENGINE_TOKEN || process.env.AI_ENGINE_TOKEN.length < 32) throw new Error("AI_ENGINE_TOKEN must be set in .env");
const enginePort = process.env.AI_ENGINE_PORT ?? "8000";
const webPort = process.env.WEB_PORT ?? "3000";
for (const port of [enginePort, webPort]) if (!/^\d+$/.test(port) || +port < 1 || +port > 65535) throw new Error("Invalid local port");
validateLocalWebOrigin(process.env.BETTER_AUTH_URL, webPort);
const { python, env } = engineRuntime(root);
const engine = spawn(python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", enginePort], {
  cwd: root, stdio: "inherit", env,
});
const web = spawn(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "--hostname", "127.0.0.1", "--port", webPort], { cwd: root, stdio: "inherit", env: process.env });
let closing = false;
function stop(code = 0) { if (closing) return; closing = true; engine.kill(); web.kill(); process.exitCode = code; }
for (const child of [engine, web]) child.on("error", (error) => { console.error(error.message); stop(1); });
engine.on("exit", (code) => stop(code ?? 1));
web.on("exit", (code) => stop(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
