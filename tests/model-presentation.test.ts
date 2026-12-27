import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, formatPercent, formatUtcDate, metricDelta, modelDisplayName } from "@/lib/model-presentation";
import { jobDisplayName } from "@/server/jobs/display-name";

describe("human-readable model and job labels", () => {
  const createdAt = new Date("2026-12-20T01:03:43.000Z");

  it("keeps user names and replaces legacy ID-based model names", () => {
    expect(modelDisplayName({ name: "PPE baseline", architecture: "yolo11n", createdAt })).toBe("PPE baseline");
    expect(modelDisplayName({ name: "YOLO11 cmxwmvhcg0001w1vwlfjbdvp2", architecture: "yolo11n", createdAt })).toBe("YOLO11n model · registered Dec 20, 2026");
    expect(modelDisplayName({ name: "", architecture: null, createdAt: null })).toBe("Unnamed model");
    expect(modelDisplayName({ name: "PPE baseline", architecture: "yolo11n", createdAt }, "ar")).toBe("PPE baseline");
    expect(modelDisplayName({ name: "", architecture: null, createdAt: null }, "ar")).toBe("نموذج بلا اسم");
  });

  it("uses stored dates for old training and analysis jobs", () => {
    expect(jobDisplayName({ id: "internal", name: null, type: "TRAINING", createdAt })).toContain("Training job · created Dec 20, 2026");
    expect(jobDisplayName({ id: "internal", name: null, type: "ANALYSIS", createdAt })).toContain("Analysis job · created Dec 20, 2026");
    expect(jobDisplayName({ id: "internal", name: "Named run", type: "TRAINING", createdAt })).toBe("Named run");
  });

  it("does not invent missing times or metric deltas", () => {
    expect(formatUtcDate(null)).toBe("Unavailable");
    expect(formatDuration(null)).toBe("Unavailable");
    expect(formatDuration(2755.16)).toBe("45m 55s");
    expect(formatPercent(null)).toBe("Unavailable");
    expect(metricDelta(0.7, 0.8, false)).toBeNull();
    expect(metricDelta(null, 0.8, true)).toBeNull();
    expect(metricDelta(0.7, 0.8, true)).toBeCloseTo(10);
  });
  it("formats upload sizes and unavailable values", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(-1)).toBe("Unavailable");
  });
});
