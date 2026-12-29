export const initial = { architecture: "yolo11n", init_mode: "pretrained", epochs: 50, imgsz: 640, batch: 8, workers: 2, device: "cuda", amp: true,
  patience: 15, seed: 42, lr0: 0.01, optimizer: "auto", weight_decay: 0.0005, momentum: 0.937, warmup_epochs: 3,
  mosaic: 1, mixup: 0, degrees: 0, fliplr: 0.5, freeze: 0, deterministic: true, cache: "none", save_period: -1 };
export type Config = typeof initial;
const lowMemory = { batch: 2, imgsz: 416, workers: 1 };
export const presets: Record<string, Partial<Config>> = {
  "Quick Smoke Test": { epochs: 1, batch: 4, imgsz: 640, patience: 1 },
  "Balanced Training": {},
  "Extended Training": { epochs: 100, batch: 8, imgsz: 640, patience: 25 },
  "Low Memory": { epochs: 50, ...lowMemory, cache: "none" },
  "CPU-Compatible": { epochs: 20, batch: 2, imgsz: 320, workers: 1, device: "cpu", amp: false, cache: "none" },
};

const GiB = 1024 ** 3;
export function recommendedPreset(memoryBytes?: number) {
  return memoryBytes && memoryBytes <= 4 * GiB ? "Low Memory" : "Balanced Training";
}

export function presetSettings(name: string, prior: Config = initial, memoryBytes?: number): Config {
  const small = name === "Low Memory" || (name === "Quick Smoke Test" && recommendedPreset(memoryBytes) === "Low Memory");
  const limits = small && memoryBytes && memoryBytes <= 2 * GiB
    ? { imgsz: 320, batch: 1, workers: 0 } : small ? lowMemory : {};
  return { ...initial, ...presets[name], ...limits, architecture: prior.architecture, init_mode: prior.init_mode };
}
