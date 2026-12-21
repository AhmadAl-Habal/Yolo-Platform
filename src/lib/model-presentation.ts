type DateValue = Date | string | number | null | undefined;

export function formatUtcDate(value: DateValue, includeTime = false): string {
  if (value == null) return "Unavailable";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "short", day: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "UTC", timeZoneName: includeTime ? "short" : undefined,
  }).format(date);
}

export function formatDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "Unavailable";
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const rest = rounded % 60;
  return hours ? `${hours}h ${minutes}m ${rest}s` : `${minutes}m ${rest}s`;
}

export function modelDisplayName(model: { name: string | null; architecture: string | null; createdAt: DateValue }): string {
  const name = model.name?.trim();
  if (name && !/^YOLO11\s+c[a-z0-9]{20,}$/i.test(name)) return name;
  const architecture = model.architecture?.trim().replace(/^yolo/i, "YOLO") || "Model";
  const date = formatUtcDate(model.createdAt);
  const label = architecture === "Model" ? "Unnamed model" : `${architecture} model`;
  return date === "Unavailable" ? label : `${label} · registered ${date}`;
}

export function formatPercent(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "Unavailable";
}

export function formatBytes(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "Unavailable";
  if (value < 1024) return `${value} B`;
  const unit = Math.min(4, Math.floor(Math.log(value) / Math.log(1024)));
  return `${(value / 1024 ** unit).toFixed(1)} ${["B", "KB", "MB", "GB", "TB"][unit]}`;
}

export function metricDelta(base: number | null | undefined, candidate: number | null | undefined, sameDataset: boolean): number | null {
  if (!sameDataset || typeof base !== "number" || typeof candidate !== "number" || !Number.isFinite(base) || !Number.isFinite(candidate)) return null;
  return (candidate - base) * 100;
}
