import { describe, expect, it } from "vitest";
import { publicEngineJob, publicJobError } from "@/server/ai/public-job-error";

describe("safe job summaries", () => {
  it("withholds worker error details without mutating the engine object", () => {
    const original = { id: "fictional", state: "failed", error: "SECRET /private/path" };
    const safe = publicEngineJob(original);
    expect(safe.state).toBe("failed"); expect(JSON.stringify(safe)).not.toMatch(/SECRET|private\/path/);
    expect(original.error).toBe("SECRET /private/path"); expect(publicJobError(null)).toBeNull();
  });
});
