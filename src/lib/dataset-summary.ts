export type DatasetClass = { index: number; name: string };
export type DatasetIssue = { level: string; code: string; path?: string; message: string };
function parse(value: string): unknown { try { return JSON.parse(value); } catch { return null; } }
export function datasetSummary(mappingJson: string, statisticsJson: string, validationJson: string) {
  const rawMapping = parse(mappingJson), rawStats = parse(statisticsJson), rawIssues = parse(validationJson);
  const mapping = Array.isArray(rawMapping) && rawMapping.every((item) => item && typeof item === "object" && Number.isInteger(item.index) && typeof item.name === "string") ? rawMapping as DatasetClass[] : null;
  const stats = rawStats && typeof rawStats === "object" && !Array.isArray(rawStats) ? rawStats as Record<string, unknown> : null;
  const rawCounts = stats?.splitCounts;
  const counts = rawCounts && typeof rawCounts === "object" && !Array.isArray(rawCounts) && Object.values(rawCounts).every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0) ? rawCounts as Record<string, number> : null;
  const objectCount = typeof stats?.objectCount === "number" && Number.isFinite(stats.objectCount) && stats.objectCount >= 0 ? stats.objectCount : null;
  const issues = Array.isArray(rawIssues) && rawIssues.every((item) => item && typeof item === "object" && typeof item.level === "string" && typeof item.code === "string" && typeof item.message === "string") ? rawIssues as DatasetIssue[] : null;
  return { mapping, counts, objectCount, issues };
}
