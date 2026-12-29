// One example shared by the copy button, guide and real import fixture.
export const exampleLabel = "0 0.50 0.45 0.70 0.60";

export function exampleYaml(includeTest: boolean, roboflow = false) {
  const prefix = roboflow ? "../" : "";
  return `train: ${prefix}train/images
val: ${prefix}valid/images
${includeTest ? `test: ${prefix}test/images\n` : ""}nc: 2
names:
  0: vehicle
  1: license-plate
`;
}

export function exampleTree(includeTest: boolean) {
  const folders = includeTest ? ["train","valid","test"] : ["train","valid"];
  return ["dataset.zip", "├── data.yaml", ...folders.flatMap((name, i) => {
    const last = i === folders.length - 1;
    const line = last ? "    " : "│   ";
    return [(last ? "└── " : "├── ") + name + "/", line + "├── images/", line + "└── labels/"];
  })].join("\n");
}
