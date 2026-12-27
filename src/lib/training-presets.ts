export const initial = { architecture: "yolo11n", init_mode: "pretrained", epochs: 50, imgsz: 640, batch: 8, workers: 2, device: "cuda", amp: true,
  patience: 15, seed: 42, lr0: 0.01, optimizer: "auto", weight_decay: 0.0005, momentum: 0.937, warmup_epochs: 3,
  mosaic: 1, mixup: 0, degrees: 0, fliplr: 0.5, freeze: 0, deterministic: true, cache: "none", save_period: -1 };
export type Config = typeof initial;
export const presets: Record<string, Partial<Config>> = {
  "Quick Smoke Test": { epochs: 1, batch: 4, imgsz: 640, patience: 1 },
  "Balanced Training": {},
  "Extended Training": { epochs: 100, batch: 8, imgsz: 640, patience: 25 },
  "Low Memory": { epochs: 50, batch: 2, imgsz: 416, workers: 1, cache: "none" },
  "CPU-Compatible": { epochs: 20, batch: 2, imgsz: 320, workers: 1, device: "cpu", amp: false, cache: "none" },
};

export function presetSettings(name: string, prior: Config = initial): Config {
  return { ...initial, ...presets[name], architecture: prior.architecture, init_mode: prior.init_mode };
}
