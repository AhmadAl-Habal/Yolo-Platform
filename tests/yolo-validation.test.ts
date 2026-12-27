import AdmZip from "adm-zip";
import { describe, expect, it } from "vitest";
import { validateYoloZip } from "@/server/datasets/yolo";

function archive(entries: Record<string, string | Buffer>) { const zip = new AdmZip(); for (const [name, value] of Object.entries(entries)) zip.addFile(name, Buffer.isBuffer(value) ? value : Buffer.from(value)); return zip.toBuffer(); }
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLw9wAAAABJRU5ErkJggg==", "base64");

describe("YOLO archive validation", () => {
  it("counts each labelled image once even when it has multiple boxes", () => {
    const result = validateYoloZip(archive({
      "data.yaml": "train: train/images\nval: valid/images\nnames: [vehicle, plate]",
      "train/images/a.png": pixel,
      "train/labels/a.txt": "0 0.5 0.5 0.9 0.9\n1 0.5 0.6 0.2 0.1",
      "valid/images/b.png": pixel,
      "valid/labels/b.txt": "",
    }));
    expect(result.summary).toMatchObject({ labelledImages: 1, negativeImages: 1, objectCount: 2, perClass: { vehicle: 1, plate: 1 } });
  });
  it("keeps class indexes and accepts valid negative samples", () => { const result = validateYoloZip(archive({ "data.yaml": "train: train/images\nval: valid/images\nnames: [coral, fish]", "train/images/a.png": pixel, "train/labels/a.txt": "1 0.5 0.5 0.2 0.2", "valid/images/b.png": pixel, "valid/labels/b.txt": "" })); expect(result.issues.filter((issue) => issue.level === "error")).toEqual([]); expect(result.names).toEqual(["coral", "fish"]); expect(result.summary.negativeImages).toBe(1); expect(result.summary.perClass.fish).toBe(1); });
  it("rejects external configuration paths and invalid boxes", () => { const result = validateYoloZip(archive({ "data.yaml": "train: /outside\nval: valid/images\nnames: [flower]", "train/images/a.png": pixel, "train/labels/a.txt": "0 0.95 0.5 0.2 0.2", "valid/images/b.png": pixel })); expect(result.issues.map((issue) => issue.code)).toContain("UNSAFE_CONFIG_PATH"); expect(result.issues.map((issue) => issue.code)).toContain("INVALID_BOX"); });
  it("normalizes Roboflow split references only when the image folders exist inside the archive", () => { const result = validateYoloZip(archive({ "data.yaml": "train: ../train/images\nval: ../valid/images\ntest: ../test/images\nnc: 1\nnames: ['forklift']\nroboflow:\n  license: CC BY 4.0", "train/images/a.png": pixel, "valid/images/b.png": pixel, "test/images/c.png": pixel })); expect(result.issues.filter((issue) => issue.level === "error")).toEqual([]); expect(result.normalizedSplits).toEqual({ train: "train/images", val: "valid/images", test: "test/images" }); expect(result.names).toEqual(["forklift"]); });
  it("supports images/train and images/val and refuses missing or escaping folders", () => { const good = validateYoloZip(archive({ "data.yaml": "train: images/train\nval: images/val\nnames: [person]", "images/train/a.png": pixel, "images/val/b.png": pixel })); expect(good.issues.filter((issue) => issue.level === "error")).toEqual([]); const missing = validateYoloZip(archive({ "data.yaml": "train: ../train/images\nval: valid/images\nnames: [person]", "images/train/a.png": pixel, "valid/images/b.png": pixel })); expect(missing.issues.map((issue) => issue.code)).toContain("MISSING_SPLIT_DIRECTORY"); const unsafe = validateYoloZip(archive({ "data.yaml": "train: ../../train/images\nval: valid/images\nnames: [person]", "train/images/a.png": pixel, "valid/images/b.png": pixel })); expect(unsafe.issues.map((issue) => issue.code)).toContain("UNSAFE_CONFIG_PATH"); });
  it("blocks unsafe ZIP paths before decompressing content", () => { const bad = validateYoloZip(archive({ "data.yaml": "train: train/images\nval: valid/images\nnames: [person]", "train/images/a.png": pixel, "valid/images/b.png": pixel, "train/images/file:stream.png": pixel })); expect(bad.issues.map((issue) => issue.code)).toContain("UNSAFE_PATH"); expect(bad.summary.objectCount).toBe(0); });
});
