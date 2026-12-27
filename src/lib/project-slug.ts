export function projectSlug(name: string): string {
  const latin = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64).replace(/-$/g, "");
  if (latin) return latin;
  // Arabic and other non-Latin names keep their display text; only the URL key uses a stable suffix.
  let hash = 2166136261;
  for (const char of name.trim()) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return `project-${(hash >>> 0).toString(36)}`;
}

export const validProjectSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 80;
