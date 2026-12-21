import fs from "node:fs";
import { validateYoloZip } from "../../src/server/datasets/yolo";

const path = process.argv[2];
if (!path) throw new Error("Pass the import ZIP path");
const buffer = fs.readFileSync(path);
const result = validateYoloZip(buffer);
const { previews, ...summary } = result.summary;
void previews;
console.log(JSON.stringify({ bytes: buffer.length, names: result.names, summary,
  issues: result.issues.slice(0, 20), issueCount: result.issues.length }));
if (result.issues.some((issue) => issue.level === "error")) process.exitCode = 1;
