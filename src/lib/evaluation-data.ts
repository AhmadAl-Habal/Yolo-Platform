export const metricKeys = ["precision", "recall", "mAP50", "mAP50_95"] as const;
export type MetricKey = (typeof metricKeys)[number];
export type Scores = Record<MetricKey, number | null>;
export type ClassScore = Scores & { name: string; index: number };
export type HistoryPoint = { epoch: number; trainBox: number | null; trainClass: number | null; trainDfl: number | null; valBox: number | null; valClass: number | null; valDfl: number | null; precision: number | null; recall: number | null; mAP50: number | null; mAP50_95: number | null };
export type SplitEvaluation = { scores: Scores; perClass: ClassScore[]; history: HistoryPoint[]; durationSeconds: number | null };
export type Plot = { title: string; url: string; kind?: "training" | "confusion" | "precisionRecall"; split?: "test" | "val" | "training" };
export type EvaluationModel = {
  quickProjectId?: string;
  id: string; name: string; storedName: string; version: string; projectName: string; datasetName: string; datasetVersionId: string | null;
  architecture: string | null; status: string; modelCreatedAt: string; trainingStartedAt: string | null;
  epochsCompleted: number | null; configuredEpochs: number | null; durationSeconds: number | null;
  configuration: Record<string, string>; autoConfig?: Record<string, string>; artifactKey: string | null; runKey: string | null;
  hasRawMetrics?: boolean; history?: HistoryPoint[];
  provenance: Record<string, string>;
  classColors: Record<string, string>;
  validation: SplitEvaluation | null; test: SplitEvaluation | null;
  trainingPlot: Plot | null; confusionPlot: Plot | null; precisionRecallPlot: Plot | null;
};

const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const score = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
const loss = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const duration = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const scores = (value: Record<string, unknown>): Scores => ({ precision: score(value.precision), recall: score(value.recall), mAP50: score(value.mAP50), mAP50_95: score(value.mAP50_95) });

export function trainingHistory(rows: unknown[]): HistoryPoint[] {
  return rows.map(item => {
    const row = Object.fromEntries(Object.entries(object(item)).map(([key, value]) => [key.trim(), value]));
    if (typeof row.epoch !== "number" || !Number.isSafeInteger(row.epoch) || row.epoch < 1) return null;
    const metric = (...names: string[]) => {
      for (const name of names) {
        const key = "metrics/" + name;
        if (Object.hasOwn(row, key)) return score(row[key]);
      }
      return null;
    };
    return { epoch: row.epoch, trainBox: loss(row["train/box_loss"]), trainClass: loss(row["train/cls_loss"]), trainDfl: loss(row["train/dfl_loss"]),
      valBox: loss(row["val/box_loss"]), valClass: loss(row["val/cls_loss"]), valDfl: loss(row["val/dfl_loss"]),
      precision: metric("precision(B)", "precision"), recall: metric("recall(B)", "recall"),
      mAP50: metric("mAP50(B)", "mAP50", "mAP_0.5", "mAP@0.5"),
      mAP50_95: metric("mAP50-95(B)", "mAP50-95", "mAP_0.5:0.95", "mAP@0.5:0.95") };
  }).filter((item): item is HistoryPoint => item !== null).sort((a, b) => a.epoch - b.epoch);
}

export function parseTrainingCsv(csv: string): Record<string, number>[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const keys = header.split(",").map(key => key.trim());
  return lines.flatMap(line => {
    const values = line.split(",");
    const row: Record<string, number> = {};
    keys.forEach((key, i) => {
      const value = values[i]?.trim();
      if (key && value && Number.isFinite(Number(value))) row[key] = Number(value);
    });
    return Number.isSafeInteger(row.epoch) && row.epoch > 0 ? [row] : [];
  });
}

export type HistoryMetric = Exclude<keyof HistoryPoint, "epoch">;
export function summarizeSeries(history: HistoryPoint[], key: HistoryMetric) {
  let latest: { value: number; epoch: number } | null = null;
  let best: typeof latest | { value: number; epoch: number } = null;
  const minimize = key.startsWith("train") || key.startsWith("val");
  for (const row of history) {
    const value = row[key];
    if (value == null) continue;
    latest = { epoch: row.epoch, value };
    if (!best || (minimize ? value < best.value : value > best.value)) best = latest;
  }
  return { latest, best };
}

export function parseEvaluation(value: unknown, expectedSplit: "val" | "test"): SplitEvaluation | null {
  const raw = object(value);
  if (raw.split !== expectedSplit) return null;
  const classes = Array.isArray(raw.perClass) ? raw.perClass : [];
  const perClass = classes.map((item, index) => {
    const row = object(item);
    return typeof row.name === "string" && row.name.trim() ? { name: row.name.trim(), index: typeof row.index === "number" ? row.index : index, ...scores(row) } : null;
  }).filter((item): item is ClassScore => item !== null);
  const rows = Array.isArray(raw.trainingHistory) ? raw.trainingHistory : [];
  const history = trainingHistory(rows);
  return { scores: scores(raw), perClass, history, durationSeconds: duration(raw.trainingDurationSeconds) };
}
