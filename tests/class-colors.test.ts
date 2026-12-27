import { describe, expect, it } from "vitest";
import { nextClassColor, resolveClassColors, validClassColor } from "@/lib/class-colors";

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
