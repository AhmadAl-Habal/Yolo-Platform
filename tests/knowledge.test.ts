import { describe, expect, it } from "vitest";
import { csvCell, csvRows, identifierKey, matchClass, matchIdentifier, parseCsv, parseValues, validateKnowledgeValues } from "@/lib/knowledge";

const record = { id: "one", name: "Generic forklift", identifier: "EQ-101", valuesJson: '{"use":"lifting"}', archivedAt: null };
describe("project knowledge values", () => {
  it("validates required fields and all supported value types", () => {
    const fields = [
      { key: "title", label: "Title", type: "TEXT", required: true },
      { key: "count", label: "Count", type: "INTEGER", required: true, constraintsJson: '{"min":1,"max":10}' },
      { key: "weight", label: "Weight", type: "DECIMAL", required: false },
      { key: "active", label: "Active", type: "BOOLEAN", required: false },
      { key: "date", label: "Date", type: "DATE", required: false },
      { key: "link", label: "Link", type: "URL", required: false },
      { key: "email", label: "Email", type: "EMAIL", required: false },
      { key: "kind", label: "Kind", type: "SELECT", required: false, optionsJson: '["plant","equipment"]' },
    ];
    const valid = validateKnowledgeValues(fields, { title: "رافعة", count: "3", weight: "1.25", active: "false", date: "2026-12-22", link: "https://example.org", email: "a@example.org", kind: "equipment" });
    expect(valid.errors).toEqual({}); expect(valid.values).toMatchObject({ title: "رافعة", count: 3, weight: 1.25, active: false, kind: "equipment" });
    const invalid = validateKnowledgeValues(fields, { count: "1.5", date: "not-a-date", link: "javascript:alert(1)", email: "bad", kind: "unknown" });
    expect(Object.keys(invalid.errors)).toEqual(expect.arrayContaining(["title", "count", "date", "link", "email", "kind"]));
    expect(invalid.errorCodes).toMatchObject({ title: "REQUIRED", count: "INTEGER", date: "DATE", link: "URL", email: "EMAIL", kind: "OPTION" });
  });
  it("keeps archived matches explicit and never chooses an ambiguous identifier", () => {
    expect(matchClass(record, true).status).toBe("matched");
    expect(matchClass(null, false).status).toBe("not-configured");
    expect(matchIdentifier([record], " eq-101 ").status).toBe("matched");
    expect(matchIdentifier([record], "missing").status).toBe("unmatched");
    expect(matchIdentifier([record, { ...record, id: "two" }], "eq-101").status).toBe("ambiguous");
    expect(matchIdentifier([{ ...record, archivedAt: new Date() }], "eq-101").status).toBe("archived-or-unavailable");
    expect(identifierKey("  ＥＱ-101 ")).toBe("eq-101");
    expect(parseValues("not-json")).toEqual({});
  });
  it("parses quoted Unicode CSV and escapes spreadsheet formulas", () => {
    expect(parseCsv('\uFEFFname,description\r\n"رافعة","Line 1\nLine ""two"""\r\n')).toEqual([["name", "description"], ["رافعة", 'Line 1\nLine "two"']]);
    expect(parseCsv(csvRows([["name", "identifier"], ["Forklift", "A-1"]]))).toEqual([["name", "identifier"], ["Forklift", "A-1"]]);
    expect(() => parseCsv('name\n"bad"suffix')).toThrow();
    expect(csvCell("=HYPERLINK(1)")).toBe('"\'=HYPERLINK(1)"');
    expect(csvCell(-2)).toBe('"-2"');
  });
});
