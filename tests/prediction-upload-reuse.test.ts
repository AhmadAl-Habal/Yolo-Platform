import { beforeEach, describe, expect, it, vi } from "vitest";
const { fake } = vi.hoisted(() => ({ fake: {
  project: { findUnique: vi.fn() }, job: { findMany: vi.fn() }, libraryImage: { findFirst: vi.fn() },
} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "fixture-user" } }) }, $context: Promise.resolve({ isTrustedOrigin: () => true }) } }));
vi.mock("@/server/db/client", () => ({ db: fake }));
vi.mock("@/server/activity", () => ({ recordActivity: async () => {} }));
vi.mock("image-size", () => ({ imageSize: () => ({ width: 10, height: 10 }) }));
import { POST } from "@/app/api/projects/[id]/catalog/route";

const image = { id: "existing", projectId: "p", archivedAt: null, fileName: "existing.jpg" };
async function upload(reuse: boolean) {
  const form = new FormData(); form.set("kind", "images"); if (reuse) form.set("reuseExisting", "true");
  form.append("images", new File(["fictional bytes"], "new.jpg", { type: "image/jpeg" }));
  return POST(new Request("http://localhost/api/projects/p/catalog", { method: "POST", headers: { origin: "http://localhost" }, body: form }), { params: Promise.resolve({ id: "p" }) });
}
beforeEach(() => { vi.resetAllMocks(); fake.project.findUnique.mockResolvedValue({ id: "p" }); fake.job.findMany.mockResolvedValue([]); fake.libraryImage.findFirst.mockResolvedValue(image); });
describe("prediction upload duplicate reuse", () => {
  it("reuses the same project image only when explicitly requested", async () => {
    const response = await upload(true); expect(response.status).toBe(201); expect(await response.json()).toEqual([image]); expect(response.headers.get("x-reused-count")).toBe("1");
    const ordinary = await upload(false); expect(await ordinary.json()).toEqual([]); expect(ordinary.headers.get("x-reused-count")).toBe("0");
  });
  it("does not reuse archived or temporary Quick Test images", async () => {
    fake.libraryImage.findFirst.mockResolvedValue({ ...image, archivedAt: new Date() }); expect(await (await upload(true)).json()).toEqual([]);
    fake.libraryImage.findFirst.mockResolvedValue(image); fake.job.findMany.mockResolvedValue([{ configurationJson: JSON.stringify({ quickTest: true, saved: false, temporaryImageId: "existing" }) }]);
    expect(await (await upload(true)).json()).toEqual([]);
  });
});
