import { describe, expect, it } from "vitest";
import { initial } from "@/lib/training-presets";
import { trainingFieldCopy } from "@/lib/training-field-copy";

describe("training field translations", () => {
  it("translates every built-in numeric field without changing unknown user-defined values", () => {
    // These controls are hidden, but Evaluation still displays every saved parameter.
    const fields = Object.entries(initial).filter(([, value]) => typeof value === "number");
    expect(fields.length).toBe(16);
    for (const [key] of fields) {
      const label = key.replaceAll("_", " ");
      const translated = trainingFieldCopy("ar", key, label, "English help");
      expect(translated.label).not.toBe(label);
      expect(translated.help).not.toBe("English help");
      expect(trainingFieldCopy("en", key, label, "English help")).toEqual({ label, help: "English help" });
    }
    expect(trainingFieldCopy("ar", "custom", "Owner name", "Owner text")).toEqual({ label: "Owner name", help: "Owner text" });
  });
});
