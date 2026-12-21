import { describe, expect, it } from "vitest";
import { nextClassColor, resolveClassColors, validClassColor } from "@/lib/class-colors";
import { modelReadiness } from "@/server/models/readiness";

describe("class colors", () => {
  const classes = [
    { id: "b", projectId: "ppe", stableKey: "b", displayName: "helmet", color: "#2563eb" },
    { id: "a", projectId: "ppe", stableKey: "a", displayName: "vest", color: "#2563eb" },
    { id: "c", projectId: "other", stableKey: "c", displayName: "helmet", color: "#2563eb" },
  ];
  it("repairs legacy duplicate colors deterministically within each project", () => {
    const first = resolveClassColors(classes);
    const reversed = resolveClassColors([...classes].reverse());
    expect(first).toEqual(reversed);
    expect(first.get("a")).not.toBe(first.get("b"));
    expect(first.get("c")).toBe("#2563eb");
    expect(validClassColor(nextClassColor(first.values()))).toBe(true);
  });
  it("preserves a saved custom color", () => {
    const colors = resolveClassColors(classes.map((item) => item.id === "b" ? { ...item, color: "#be185d" } : item));
    expect(colors.get("b")).toBe("#be185d");
  });
});

describe("model readiness", () => {
  const model = { projectId: "ppe", status: "REGISTERED", format: "PYTORCH", artifactKey: "ppe/checkpoint.pt" };
  it("never treats a registered import as validated or ready", () => {
    expect(modelReadiness(model, true).ready).toBe(false);
    expect(modelReadiness(model, true).label).toBe("Registered");
    expect(modelReadiness({ ...model, status: "VALIDATED" }, false).ready).toBe(false);
    expect(modelReadiness({ ...model, status: "VALIDATED" }, true).ready).toBe(true);
  });
});
