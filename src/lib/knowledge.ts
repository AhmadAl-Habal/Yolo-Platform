export const knowledgeTypes = ["TEXT", "LONG_TEXT", "INTEGER", "DECIMAL", "BOOLEAN", "DATE", "URL", "EMAIL", "SELECT", "IDENTIFIER"] as const;
export type KnowledgeType = typeof knowledgeTypes[number];
export type KnowledgeFieldSpec = { key: string; label: string; type: string; required: boolean; optionsJson?: string | null; constraintsJson?: string | null; defaultJson?: string | null; uniqueValue?: boolean };
export type KnowledgeRecordData = { id: string; name: string; description?: string | null; identifier?: string | null; valuesJson: string; archivedAt?: Date | string | null };
export type KnowledgeMatch = { status: "not-configured" | "unmatched" | "matched" | "ambiguous" | "manually-linked" | "archived-or-unavailable"; method: "class" | "identifier" | "manual" | null; record: KnowledgeRecordData | null };

export const identifierKey = (value: string) => value.trim().normalize("NFKC").toLocaleLowerCase("en-US");
export function parseValues(value: string): Record<string, unknown> { try { const parsed: unknown = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}; } catch { return {}; } }
function options(field: KnowledgeFieldSpec): string[] { try { const parsed: unknown = JSON.parse(field.optionsJson ?? "[]"); return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []; } catch { return []; } }
function constraints(field: KnowledgeFieldSpec): { min?: number; max?: number; minLength?: number; maxLength?: number } { try { return JSON.parse(field.constraintsJson ?? "{}") as { min?: number; max?: number; minLength?: number; maxLength?: number }; } catch { return {}; } }
function validDate(text: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false; const date = new Date(`${text}T00:00:00Z`); return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === text; }
export function validateKnowledgeValues(fields: KnowledgeFieldSpec[], input: Record<string, unknown>): { values: Record<string, string | number | boolean | null>; errors: Record<string, string>; errorCodes: Record<string, string> } {
  const values: Record<string, string | number | boolean | null> = {}, errors: Record<string, string> = {}, errorCodes: Record<string, string> = {};
  const fail = (key: string, code: string, message: string) => { errors[key] = message; errorCodes[key] = code; };
  for (const field of fields) {
    const raw = input[field.key] ?? (field.defaultJson ? (() => { try { return JSON.parse(field.defaultJson); } catch { return null; } })() : null);
    if (raw === null || raw === undefined || raw === "") { if (field.required) fail(field.key, "REQUIRED", `${field.label} is required.`); else values[field.key] = null; continue; }
    const limit = constraints(field);
    if (field.type === "BOOLEAN") { if (raw === true || raw === false || raw === "true" || raw === "false") values[field.key] = raw === true || raw === "true"; else fail(field.key, "BOOLEAN", `${field.label} must be yes or no.`); continue; }
    if (field.type === "INTEGER" || field.type === "DECIMAL" || field.type === "NUMBER") {
      const number = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
      if (!Number.isFinite(number) || (field.type === "INTEGER" && !Number.isInteger(number))) fail(field.key, field.type === "INTEGER" ? "INTEGER" : "NUMBER", `${field.label} must be ${field.type === "INTEGER" ? "a whole" : "a valid"} number.`);
      else if (limit.min !== undefined && number < limit.min || limit.max !== undefined && number > limit.max) fail(field.key, "RANGE", `${field.label} is outside the allowed range.`);
      else values[field.key] = number;
      continue;
    }
    if (typeof raw !== "string") { fail(field.key, "TEXT", `${field.label} must be text.`); continue; }
    const text = raw.trim();
    if (text.length > (limit.maxLength ?? (field.type === "LONG_TEXT" ? 10000 : 500)) || text.length < (limit.minLength ?? 0)) { fail(field.key, "LENGTH", `${field.label} has an invalid length.`); continue; }
    if (field.type === "SELECT" && !options(field).includes(text)) fail(field.key, "OPTION", `Choose a listed value for ${field.label}.`);
    else if (field.type === "DATE" && !validDate(text)) fail(field.key, "DATE", `${field.label} must be a valid date (YYYY-MM-DD).`);
    else if (field.type === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) fail(field.key, "EMAIL", `${field.label} must be a valid email address.`);
    else if (field.type === "URL" && (() => { try { return !["http:", "https:"].includes(new URL(text).protocol); } catch { return true; } })()) fail(field.key, "URL", `${field.label} must be an HTTP or HTTPS URL.`);
    else values[field.key] = text;
  }
  return { values, errors, errorCodes };
}

export function matchIdentifier(records: KnowledgeRecordData[], identifier: string): KnowledgeMatch {
  const key = identifierKey(identifier);
  if (!key) return { status: "not-configured", method: null, record: null };
  const matches = records.filter((record) => record.identifier && identifierKey(record.identifier) === key);
  if (matches.length > 1) return { status: "ambiguous", method: "identifier", record: null };
  if (!matches.length) return { status: "unmatched", method: "identifier", record: null };
  const record = matches[0];
  return { status: record.archivedAt ? "archived-or-unavailable" : "matched", method: "identifier", record };
}
export function matchClass(record: KnowledgeRecordData | null | undefined, configured: boolean): KnowledgeMatch {
  if (!configured) return { status: "not-configured", method: null, record: null };
  if (!record || record.archivedAt) return { status: "archived-or-unavailable", method: "class", record: record ?? null };
  return { status: "matched", method: "class", record };
}

export function parseCsv(input: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false, closed = false;
  const source = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) { if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; } else if (char === '"') { quoted = false; closed = true; } else cell += char; }
    else if (char === '"') { if (cell || closed) throw new Error("Invalid CSV quote."); quoted = true; }
    else if (char === ",") { row.push(cell); cell = ""; closed = false; }
    else if (char === "\n" || char === "\r") { if (char === "\r" && source[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; closed = false; }
    else if (closed) throw new Error("Unexpected content after a quoted CSV value.");
    else cell += char;
  }
  if (quoted) throw new Error("Unclosed CSV quoted value.");
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  return rows.filter((entry) => entry.some((value) => value !== ""));
}
export function csvCell(value: unknown): string { let text = value == null ? "" : String(value); if (typeof value === "string" && /^[\s]*[=+@-]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; }
export function csvRows(rows: unknown[][]): string { return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n"; }
