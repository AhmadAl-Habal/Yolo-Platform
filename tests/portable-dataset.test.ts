import { fixtures } from "./fixture-images";
import { execFileSync } from "node:child_process";
import { parse } from "yaml";
import { expect, it, vi } from "vitest";
import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { exampleLabel, exampleYaml } from "@/lib/dataset-guide";
import { validateYoloZip } from "@/server/datasets/yolo";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/auth", () => ({ auth: { api: { getSession: async () => ({ user: {} }) },
  $context: { isTrustedOrigin: (s: string) => s === "http://localhost" } } }));

const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLw9wAAAABJRU5ErkJggg==", "base64");
const config = "train: ..\\train\\images\nval: ../valid/images\nnames: [vehicle]\n";
function example() {
  const zip = new AdmZip();
  zip.addFile("تجربة/data.yml", Buffer.from(config));
  zip.addFile("تجربة/train/images/صورة.png", pixel);
  zip.addFile("تجربة/train/labels/صورة.TXT", Buffer.from("0 0.5 0.5 0.5 0.5"));
  zip.addFile("تجربة/valid/images/test.png", pixel);
  zip.addFile("تجربة/README.txt", Buffer.from("license metadata"));
  zip.addFile("__MACOSX/._data.yml", Buffer.alloc(0));
  return zip;
}

it("distinguishes damaged ZIPs, traversal, case collisions, links and ambiguous roots", () => {
  const codes = (b: Buffer) => validateYoloZip(b).issues.map(i => i.code);
  expect(codes(Buffer.from("not an archive"))).toEqual(["INVALID_ARCHIVE"]);
  const bytes = example().toBuffer();
  expect(codes(bytes.subarray(0, -22))).toEqual(["ARCHIVE_INCOMPLETE"]);
  for (const [name, code] of [["تجربة/Train/other.txt", "DUPLICATE_PATH"], ["other/data.yaml", "MULTIPLE_CONFIGS"],
    ["تجربة/original-archive.zip", "DUPLICATE_PATH"], ["تجربة/training.yaml", "DUPLICATE_PATH"]]) {
    const zip = example();
    zip.addFile(name, Buffer.alloc(0));
    expect(codes(zip.toBuffer())).toContain(code);
  }
  const zip = example();
  zip.addFile("تجربة/link", Buffer.from("../path"));
  zip.getEntry("تجربة/link")!.attr = 0xa0000000;
  expect(codes(zip.toBuffer())).toContain("UNSAFE_PATH");
  const bad = example().toBuffer();
  // Mutate local and central names directly because ZIP writers sanitize paths.
  for (let i = bad.indexOf("README.txt"); i >= 0; i = bad.indexOf("README.txt", i + 10)) bad.write("..\\bad.txt", i);
  expect(codes(bad)).toContain("UNSAFE_PATH");
  const windows = example().toBuffer();
  for (let i = windows.indexOf("train/images/"); i >= 0; i = windows.indexOf("train/images/", i + 13)) windows.write("train\\images\\", i);
  expect(validateYoloZip(windows).summary.objectCount).toBe(1);
});

it("imports multipart through the route into isolated SQLite, preserving original bytes and canonical paths", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "lv-zip-"));
  const filename = path.join(root, "fixture.db");
  const sqlite = new Database(filename);
  for (const folder of (await readdir("prisma/migrations", { withFileTypes: true })).filter(f => f.isDirectory()).map(f => f.name).sort()) {
    sqlite.exec(await readFile(path.join("prisma/migrations", folder, "migration.sql"), "utf8"));
  }
  sqlite.close();
  vi.stubEnv("DATABASE_URL", "file:" + filename.replaceAll("\\", "/"));
  vi.stubEnv("STORAGE_ROOT", root);
  const { db } = await import("@/server/db/client");
  const { POST } = await import("@/app/api/projects/[id]/datasets/import/route");
  const { listDatasetImages } = await import("@/server/datasets/explorer");
  const ctx = { params: Promise.resolve({ id: "fixture" }) };
  const post = (body: BodyInit) => POST(new Request("http://localhost/import", { method: "POST", headers: { origin: "http://localhost" }, body }), ctx);
  const send = (data: Buffer) => {
    const form = new FormData();
    form.set("archive", new File([Uint8Array.from(data)], "صور.ZIP"));
    form.set("name", "Test dataset");
    return post(form);
  };
  try {
    await db.project.create({ data: { id: "fixture", name: "Fixture", slug: "fixture" } });
    expect(await (await post("bad multipart")).json()).toMatchObject({ issue: { code: "UPLOAD_INCOMPLETE" } });
    const bytes = example().toBuffer();
    expect(await (await send(bytes.subarray(0, -22))).json()).toMatchObject({ issue: { code: "ARCHIVE_INCOMPLETE" } });
    expect(await db.dataset.count()).toBe(0);
    const imported = await send(bytes);
    expect(imported.status).toBe(201);
    const { version } = await imported.json();
    expect(version.status).toBe("READY");
    const folder = path.join(root, "datasets", version.storageKey);
    expect(await readFile(path.join(folder, "data.yaml"), "utf8")).toEqual(config);
    expect(await readFile(path.join(folder, "training.yaml"), "utf8")).toContain("train: train/images");
    expect(await readFile(path.join(folder, "README.txt"), "utf8")).toBe("license metadata");
    expect(await readFile(path.join(folder, "original-archive.zip"))).toEqual(bytes);
    const train = await listDatasetImages(version, "train", 1);
    expect(train.images[0].boxes).toHaveLength(1);
    expect((await send(bytes)).status).toBe(409);
    expect(await db.datasetVersion.count()).toBe(1);
    expect(await readdir(path.join(root, "datasets"))).toEqual([version.storageKey]);

    // Distinct tiny JPEG fixtures. Training rejects identical image content across splits.
    const roots: string[] = [];
    for (const prefix of ["", "../"]) for (const wrapper of ["", "example/"])
    for (const separator of ["/", "\\"]) for (const withTest of [true, false]) {
      const guide = new AdmZip();
      const yaml = exampleYaml(withTest, !!prefix).replaceAll("/", separator);
      expect(yaml).toContain("train: " + (prefix+"train/images").replaceAll("/",separator));
      guide.addFile(wrapper + "data.yaml", Buffer.from(yaml));
      const splits = withTest ? ["train","valid","test"] : ["train","valid"];
      for (const [index, split] of splits.entries()) {
        const jpeg = Buffer.from(fixtures[index], "base64");
        guide.addFile(wrapper + split + "/images/image_01.jpg", jpeg);
        guide.addFile(wrapper + split + "/labels/image_01.txt", Buffer.from(exampleLabel));
      }
      const bytes = guide.toBuffer();
      const normalized = {train:"train/images", val:"valid/images", ...(withTest ? { test: "test/images" } : {})};
      expect(validateYoloZip(bytes)).toMatchObject({
        normalizedSplits: normalized,
        names:["vehicle", "license-plate"], issues:[],
        summary: {objectCount: splits.length, splitCounts: withTest ? {train:1,val:1,test:1} : {train:1,val:1}},
      });
      const response = await send(bytes);
      expect(response.status).toBe(201);
      const {version: ready} = await response.json();
      expect(ready.status).toBe("READY");
      const split = await listDatasetImages(ready, "train", 1);
      expect(split.images[0].boxes).toHaveLength(1);
      expect(await readFile(path.join(root, "datasets", ready.storageKey, "data.yaml"),"utf8")).toBe(yaml);
      const datasetRoot = path.join(root, "datasets", ready.storageKey);
      expect(parse(await readFile(path.join(datasetRoot, "training.yaml"), "utf8"))).toEqual({
        ...normalized, nc:2, names:{0:"vehicle",1:"license-plate"}
      });
      roots.push(datasetRoot);
    }
    expect(roots).toHaveLength(16);
    for (const invalid of ["../../train/images","../other/train/images", "/train/images","C:\\train\\images","train/../images"]) {
      const zip = example();
      zip.updateFile("تجربة/data.yml", Buffer.from(config.replace("..\\train\\images", invalid)));
      const bytes = zip.toBuffer();
      expect(validateYoloZip(bytes).issues.map(i=>i.code)).toContain("UNSAFE_CONFIG_PATH");
      const response = await send(bytes);
      const { version } = await response.json();
      expect(version.status).toBe("INVALID");
      expect(await readdir(path.join(root, "datasets", version.storageKey))).not.toContain("training.yaml");
    }
    // Optionally exercise the actual Python training path against these exact imported folders.
    if (process.env.LOCALVISION_DATASET_PYTHON) {
      const output = execFileSync(process.env.LOCALVISION_DATASET_PYTHON, ["-B", "-c", `
import json,sys,yaml
from pathlib import Path
from localvision_ai.datasets import load_dataset,write_training_yaml
roots=json.load(sys.stdin)
for folder in map(Path,roots):
    info=load_dataset(folder/"data.yaml",folder.parent)
    expected=yaml.safe_load((folder/"training.yaml").read_text())
    assert info.names==["vehicle","license-plate"]
    names={"train","val","test"} if "test" in expected else {"train","val"}
    assert info.annotation_counts==info.image_counts=={k:1 for k in names}
    actual=yaml.safe_load(write_training_yaml(info,folder/"run.yaml").read_text())
    assert all(Path(actual[k]).samefile(folder/expected[k]) and Path(actual[k]).is_dir() for k in names), (actual,expected)
for value in ["../../train/images","../other/train/images","/train/images","C:/train/images","train/../images"]:
    bad=folder/"invalid.yaml"
    bad.write_text(yaml.safe_dump(dict(expected,train=value)))
    try: load_dataset(bad,folder.parent)
    except ValueError as exc: assert "Unsafe" in str(exc)
    else: raise AssertionError(value)
print(len(roots))
`], { input: JSON.stringify(roots), encoding: "utf8", env: { ...process.env, PYTHONPATH: path.resolve("ai/src") } });
      expect(output.trim()).toBe("16");
    }
  } finally {
    await db.$disconnect();
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  }
}, 20000);
