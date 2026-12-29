const fields = ["architecture", "init_mode", "epochs", "imgsz", "batch", "workers", "device", "optimizer", "lr0"] as const;
type Field = typeof fields[number];
export type Settings = Partial<Record<Field, string | number>>;
type Row = Record<string, unknown>;
const object = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
const seconds = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;

// A projection for read-only views. Never use it to start or reproduce a job.
export function trainingSummary(config: Row, run?: Row | null, status?: Row | null) {
  const recorded = object(run?.configuration);
  const effective = object(run?.effectiveConfiguration);
  const settings: Settings = {};
  for (const key of fields) {
    const value = config[key] ?? recorded[key] ?? effective[key];
    if ((typeof value === "string" && value.trim()) || (typeof value === "number" && Number.isFinite(value))) settings[key] = value;
  }
  if (settings.epochs == null && count(status?.epochs) !== null) settings.epochs = Number(status?.epochs);
  if (settings.device == null && typeof status?.device === "string") settings.device = status.device;
  const resolved = effective.resolvedOptimizer;
  const rate = object(effective.resolvedOptimizerDefaults).lr;
  const autoConfig: Record<string, string> = {};
  if (typeof resolved === "string" && resolved.trim()) {
    if (settings.optimizer === "auto") autoConfig.optimizer = resolved;
    settings.optimizer = resolved;
  }
  if (typeof rate === "number" && Number.isFinite(rate)) {
    if (autoConfig.optimizer || settings.optimizer === "auto") autoConfig.lr0 = String(rate);
    settings.lr0 = rate;
  }
  return {
    settings, autoConfig,
    epochsCompleted: count(run?.epochsCompleted) ?? count(status?.epoch),
    durationSeconds: seconds(run?.durationSeconds) ?? seconds(status?.elapsedSeconds),
  };
}
export type TrainingSummary = ReturnType<typeof trainingSummary>;

export function storedSettings(json: string): Row {
  try { return object(JSON.parse(json)); } catch { return {}; }
}

export function observedDuration(start?: string | null, finish?: string | null) {
  if (!start || !finish) return null;
  return seconds((Date.parse(finish) - Date.parse(start)) / 1000);
}

export function deviceLabel(device: unknown) {
  if (typeof device !== "string" && typeof device !== "number") return null;
  const value = String(device).trim();
  if (/^cpu$/i.test(value)) return "CPU";
  if (/^(cuda(:0)?|0)$/i.test(value)) return "NVIDIA CUDA";
  return value || null;
}
