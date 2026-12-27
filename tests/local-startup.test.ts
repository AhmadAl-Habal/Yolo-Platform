import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";

describe("local startup origin", () => {
  it("accepts matching local ports and rejects a mismatch before starting services", () => {
    const moduleUrl = pathToFileURL(path.join(process.cwd(), "scripts/local-origin.mjs")).href;
    const code = `import {validateLocalWebOrigin as check} from ${JSON.stringify(moduleUrl)}; check("http://localhost:3001", "3001"); check("http://127.0.0.1:3001", "3001"); let rejected = false; try { check("http://localhost:3000", "3001"); } catch { rejected = true; } if (!rejected) process.exit(1);`;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8", timeout: 10000 });
    expect(result.status).toBe(0);
  });
});
