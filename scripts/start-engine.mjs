import "dotenv/config";
import { spawn } from "node:child_process";
import { engineRuntime } from "./engine-python.mjs";

const root = process.cwd();
if (!process.env.AI_ENGINE_TOKEN || process.env.AI_ENGINE_TOKEN.length < 32) throw new Error("AI_ENGINE_TOKEN must be set in .env");
const { python, env } = engineRuntime(root);
const child = spawn(python, ["-m", "uvicorn", "localvision_ai.api:app", "--host", "127.0.0.1", "--port", process.env.AI_ENGINE_PORT ?? "8000"], {
  cwd: root, stdio: "inherit", env,
});
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
