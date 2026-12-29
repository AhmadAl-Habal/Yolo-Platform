import { spawnSync } from "node:child_process";
import path from "node:path";

export function engineRuntime(root) {
  const python = path.join(root, "ai", ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const env = { ...process.env, PYTHONPATH: path.join(root, "ai", "src"), PYTHONUTF8: "1", PYTHONNOUSERSITE: "1" };
  delete env.PYTHONHOME;
  // Validate before starting either service. Never use a global Python or install packages at startup.
  const check = spawnSync(python, ["-c", `
import sys, importlib.metadata as packages
if sys.prefix == sys.base_prefix:
    sys.exit(1)
for name in ("uvicorn", "fastapi", "ultralytics", "torchvision"):
    packages.version(name)
print(packages.version("torch"))
`], { cwd: root, env, encoding: "utf8", timeout: 15000, windowsHide: true });
  if (check.status !== 0) throw new Error("AI environment missing or incomplete. Create ai/.venv with Python 3.11, install one PyTorch profile and app.txt. See docs/installation.md.");
  const version = check.stdout.trim();
  console.info("LocalVision engine:", python, "PyTorch", version);
  if (version.endsWith("+cpu")) console.info("CPU-only PyTorch. For NVIDIA, stop both services, install ai/requirements/cuda.txt in ai/.venv, run ai/verify-cuda.py and restart.");
  return { python, env };
}
