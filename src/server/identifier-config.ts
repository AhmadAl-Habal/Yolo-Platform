import { identifierConfigSchema } from "@/server/ai/contracts";

export function identifierClasses(mapping: string): string[] {
  try {
    const values: unknown = JSON.parse(mapping);
    if (!Array.isArray(values)) return [];
    return [...new Set<string>(values.flatMap(item => typeof item?.name === "string" && item.name.trim() ? [item.name] : []))];
  } catch { return []; }
}

export function validateIdentifierConfig(value: unknown, classMappingJson: string) {
  if (value == null) return undefined;
  const config = identifierConfigSchema.parse(value);
  const names = new Set(identifierClasses(classMappingJson));
  for (const role of [config.plateClasses, config.vehicleClasses]) {
    if (role.length !== new Set(role).size) throw new Error("Duplicate class selection.");
  }
  if ([...config.plateClasses, ...config.vehicleClasses].some((name) => !names.has(name))) throw new Error("Identifier classes must match the selected model's class names.");
  if (config.plateClasses.some((name) => config.vehicleClasses.includes(name))) throw new Error("Plate and vehicle classes must be different.");
  return config;
}

export function storedIdentifierConfig(notes: string | null, mapping: string) {
  try { const parsed = JSON.parse(notes ?? "{}"); return validateIdentifierConfig(parsed?.identifierConfig, mapping); }
  catch { return undefined; }
}
