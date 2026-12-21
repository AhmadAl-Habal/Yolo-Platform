export type ColoredClass = { id: string; projectId: string; stableKey: string; color: string; displayName: string };

// Saturated mid-tone colors remain visible as outlines on both light and dark surfaces.
const palette = ["#2563eb", "#dc2626", "#16a34a", "#9333ea", "#ea580c", "#0891b2", "#be185d", "#4d7c0f", "#7c3aed", "#0f766e", "#b45309", "#4f46e5"];
export const validClassColor = (value: string): boolean => /^#[0-9a-f]{6}$/i.test(value);

export function nextClassColor(used: Iterable<string>): string {
  const taken = new Set(Array.from(used, (color) => color.toLowerCase()));
  for (const color of palette) if (!taken.has(color)) return color;
  for (let index = 0; index < 360; index++) {
    const hue = (index * 137.508) % 360;
    const color = hslToHex(hue, 0.7, 0.44);
    if (!taken.has(color)) return color;
  }
  throw new Error("No distinguishable class color is available.");
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const value = (channel: number) => {
    const k = (channel + hue / 30) % 12;
    const amplitude = saturation * Math.min(lightness, 1 - lightness);
    return Math.round(255 * (lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${value(0)}${value(8)}${value(4)}`;
}

export function resolveClassColors(classes: ColoredClass[]): Map<string, string> {
  const colors = new Map<string, string>();
  const byProject = new Map<string, ColoredClass[]>();
  for (const item of classes) byProject.set(item.projectId, [...(byProject.get(item.projectId) ?? []), item]);
  for (const group of byProject.values()) {
    const used = new Set<string>();
    for (const item of group.sort((a, b) => a.stableKey.localeCompare(b.stableKey) || a.id.localeCompare(b.id))) {
      const saved = item.color.toLowerCase();
      const color = validClassColor(saved) && !used.has(saved) ? saved : nextClassColor(used);
      used.add(color); colors.set(item.id, color);
    }
  }
  return colors;
}

export function classColorsByName(classes: ColoredClass[]): Record<string, string> {
  const colors = resolveClassColors(classes);
  return Object.fromEntries(classes.map((item) => [item.displayName, colors.get(item.id)!]));
}
