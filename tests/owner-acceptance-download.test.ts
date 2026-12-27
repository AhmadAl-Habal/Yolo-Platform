import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";

const { getSession, findUnique } = vi.hoisted(() => ({ getSession: vi.fn(), findUnique: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/server/db/client", () => ({ db: { modelRecord: { findUnique } } }));

it("restricts metrics to the authorized model run and preserves original bytes", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "localvision-csv-"));
  vi.stubEnv("STORAGE_ROOT", root);
  try {
    const run = path.join(root, "runs", "verified-1");
    mkdirSync(run, { recursive: true });
    const original = " epoch, train/box_loss\r\n1, 0.12300\r\n";
    writeFileSync(path.join(run, "results.csv"), original);
    const { GET } = await import("@/app/api/models/[id]/metrics/route");
    const read = () => GET(new Request("http://localhost/api/models/m/metrics?file=other.csv"), { params: Promise.resolve({ id: "m" }) });
    getSession.mockResolvedValue(null);
    expect((await read()).status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
    getSession.mockResolvedValue({ user: { id: "qa" } });
    for (const [status, runKey] of [["REGISTERED", "verified-1"], ["VALIDATED", "../verified-1"], ["VALIDATED", "missing"]]) {
      findUnique.mockResolvedValue({ status, notes: JSON.stringify({ runKey }) });
      expect((await read()).status).toBe(404);
    }
    findUnique.mockResolvedValue({ status: "VALIDATED", notes: JSON.stringify({ runKey: "verified-1" }) });
    const response = await read();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain('attachment; filename="results.csv"');
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.text()).toBe(original);
  } finally { vi.unstubAllEnvs(); }
});
