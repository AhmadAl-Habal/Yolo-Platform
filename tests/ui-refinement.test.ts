import { describe, expect, it } from "vitest";
import { datasetSummary } from "@/lib/dataset-summary";
import { isNavigationActive } from "@/lib/navigation";

describe("dataset summary and navigation", () => {
  it("keeps genuine zero counts while marking malformed saved data unavailable", () => {
    const valid = datasetSummary('[{"index":0,"name":"car"}]', '{"splitCounts":{"train":2,"test":0},"objectCount":0}', '[]');
    expect(valid.counts).toEqual({ train: 2, test: 0 }); expect(valid.objectCount).toBe(0); expect(valid.issues).toEqual([]);
    const invalid = datasetSummary('{broken', '{"splitCounts":{"train":"unknown"}}', 'not-json');
    expect(invalid.mapping).toBeNull(); expect(invalid.counts).toBeNull(); expect(invalid.objectCount).toBeNull(); expect(invalid.issues).toBeNull();
  });
  it("highlights the owning section on detail and quick-test pages without matching unrelated prefixes", () => {
    expect(isNavigationActive('/projects/example', '/projects')).toBe(true);
    expect(isNavigationActive('/datasets/example', '/datasets')).toBe(true);
    expect(isNavigationActive('/quick-test', '/analysis-jobs')).toBe(true);
    expect(isNavigationActive('/projects-other', '/projects')).toBe(false);
  });
});
