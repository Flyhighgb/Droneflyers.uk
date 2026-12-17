import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addDays, batteryAttention, batteryStats, daysBetween } from "@/lib/batteries";
import { dueState, parsePounds, formatPence } from "@/lib/maintenance";
import { completion, parseContent, riskBand, riskScore, sanitiseValues, slugId, templateSchema, type TemplateSection } from "@/lib/documents/schema";
import { SYSTEM_TEMPLATES } from "@/lib/documents/system-templates";
import { customerAddress, jobStatusMeta } from "@/lib/business";

const b = (o: Partial<Parameters<typeof batteryStats>[0][number]> = {}) => ({ label: "B1", condition: "good" as const, charge_cycles: 10, cycle_alert_at: null, next_check_on: null, ...o });

describe("batteries", () => {
  it("only flags the user's own thresholds and dates", () => {
    expect(batteryAttention(b(), "2026-12-17")).toEqual([]);
    // No built-in cycle limit: 900 cycles without a user threshold is not flagged.
    expect(batteryAttention(b({ charge_cycles: 900 }), "2026-12-17")).toEqual([]);
    expect(batteryAttention(b({ charge_cycles: 200, cycle_alert_at: 200 }), "2026-12-17").map((a) => a.kind)).toEqual(["cycles"]);
    expect(batteryAttention(b({ next_check_on: "2026-12-20" }), "2026-12-17").map((a) => a.kind)).toEqual(["check_due"]);
    expect(batteryAttention(b({ next_check_on: "2026-12-30" }), "2026-12-17")).toEqual([]);
    expect(batteryAttention(b({ next_check_on: "2026-12-10" }), "2026-12-17").map((a) => a.kind)).toEqual(["check_overdue"]);
    expect(batteryAttention(b({ condition: "poor" }), "2026-12-17").map((a) => a.kind)).toEqual(["condition"]);
    expect(batteryAttention(b({ condition: "retired", charge_cycles: 500, cycle_alert_at: 100 }), "2026-12-17")).toEqual([]);
  });

  it("summarises statistics", () => {
    const s = batteryStats([b({ charge_cycles: 10 }), b({ label: "B2", charge_cycles: 30, cycle_alert_at: 20 }), b({ label: "B3", condition: "retired", charge_cycles: 400 })], "2026-12-17");
    expect(s).toMatchObject({ total: 3, inService: 2, retired: 1, averageCycles: 20, highestCycles: { label: "B2", cycles: 30 }, needsAttention: 1 });
    expect(batteryStats([], "2026-12-17").averageCycles).toBeNull();
  });

  it("date helpers", () => {
    expect(daysBetween("2026-12-17", "2026-12-20")).toBe(3);
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2); // across the clock change
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("maintenance", () => {
  it("derives due state from recorded dates", () => {
    expect(dueState({ completed: true, due_on: "2020-01-01" }, "2026-12-17")).toBe("done");
    expect(dueState({ completed: false, due_on: "2026-12-16" }, "2026-12-17")).toBe("overdue");
    expect(dueState({ completed: false, due_on: "2026-12-17" }, "2026-12-17")).toBe("due_soon");
    expect(dueState({ completed: false, due_on: "2026-12-24" }, "2026-12-17")).toBe("due_soon");
    expect(dueState({ completed: false, due_on: "2026-12-25" }, "2026-12-17")).toBe("scheduled");
    expect(dueState({ completed: false, due_on: null }, "2026-12-17")).toBe("logged");
  });
  it("parses and formats money", () => {
    expect(parsePounds("")).toBeNull();
    expect(parsePounds("12")).toBe(1200);
    expect(parsePounds("£1,250.5")).toBe(125050);
    expect(parsePounds("12.345")).toBeNaN();
    expect(parsePounds("-3")).toBeNaN();
    expect(formatPence(125050)).toBe("£1,250.50");
    expect(formatPence(null)).toBeNull();
  });
});

describe("business hub", () => {
  it("formats addresses and statuses", () => {
    expect(customerAddress({ address_line1: "1 Street", address_line2: null, town: "Town", postcode: "AB1 2CD" })).toBe("1 Street, Town, AB1 2CD");
    expect(jobStatusMeta("in_progress").label).toBe("In progress");
  });
});

const schema: TemplateSection[] = [
  {
    id: "s",
    title: "S",
    fields: [
      { id: "t", label: "Text", type: "text" },
      { id: "c", label: "Check", type: "check" },
      { id: "y", label: "Yes/no", type: "yesno" },
      { id: "sel", label: "Pick", type: "select", options: ["A", "B"] },
      { id: "d", label: "Date", type: "date" },
      { id: "n", label: "Number", type: "number" },
      { id: "r", label: "Risks", type: "risks" },
    ],
  },
];

describe("document templates", () => {
  it("validates template structure", () => {
    expect(templateSchema.safeParse(schema).success).toBe(true);
    expect(templateSchema.safeParse([]).success).toBe(false);
    const dup = [{ id: "s", title: "S", fields: [{ id: "a", label: "A", type: "text" }, { id: "a", label: "B", type: "text" }] }];
    expect(templateSchema.safeParse(dup).success).toBe(false);
    const sel = [{ id: "s", title: "S", fields: [{ id: "a", label: "A", type: "select", options: ["only one"] }] }];
    expect(templateSchema.safeParse(sel).success).toBe(false);
    expect(templateSchema.safeParse([{ id: "s", title: "S", fields: [] }]).success).toBe(false);
  });

  it("sanitises values against the schema", () => {
    const { values, error } = sanitiseValues(schema, {
      t: "  hello ",
      c: true,
      y: "maybe",
      sel: "C",
      d: "17/12/2026",
      n: "12.5",
      r: [{ hazard: "People", likelihood: 3, severity: 4 }, { hazard: "", mitigation: "" }],
      injected: "<script>",
    });
    expect(error).toBeUndefined();
    expect(values).toEqual({
      t: "  hello ",
      c: true,
      y: null,
      sel: null,
      d: null,
      n: "12.5",
      r: [{ hazard: "People", who: "", likelihood: 3, severity: 4, mitigation: "", residual_likelihood: null, residual_severity: null }],
    });
    expect(sanitiseValues(schema, { r: [{ hazard: "x", likelihood: 9 }] }).error).toBeTruthy();
  });

  it("scores risks with labels only", () => {
    expect(riskScore(3, 4)).toBe(12);
    expect(riskScore(null, 4)).toBeNull();
    expect(riskBand(12).tone).toBe("caution");
    expect(riskBand(20).tone).toBe("danger");
    expect(riskBand(2).tone).toBe("ok");
    expect(riskBand(null).label).toBe("Not scored");
  });

  it("counts completion", () => {
    expect(completion({ schema, values: { t: "x", c: false, r: [] } })).toEqual({ total: 7, done: 1 });
    expect(parseContent(null)).toEqual({ schema: [], values: {}, templateName: null });
  });

  it("makes unique ids", () => {
    expect(slugId("Site address", new Set())).toBe("site_address");
    expect(slugId("field", new Set(["field", "field_2"]))).toBe("field_3");
  });

  it("system templates are valid and match the migration seed", () => {
    expect(SYSTEM_TEMPLATES).toHaveLength(6);
    for (const t of SYSTEM_TEMPLATES) expect(templateSchema.safeParse(t.schema).success, t.name).toBe(true);
    const sql = readFileSync(path.join(__dirname, "../supabase/migrations/20261217000400_business.sql"), "utf8");
    const seeded = [...sql.matchAll(/\('([0-9a-f-]{36})', null, '(\w+)', '([^']+)', \$json\$([\s\S]*?)\$json\$::jsonb\)/g)].map((m) => ({ id: m[1], kind: m[2], name: m[3], schema: JSON.parse(m[4]) }));
    expect(seeded).toEqual(SYSTEM_TEMPLATES);
  });

  it("templates never claim regulatory sufficiency", () => {
    const text = JSON.stringify(SYSTEM_TEMPLATES).toLowerCase();
    for (const phrase of ["compliant", "caa approved", "guarantee", "fully satisfies"]) expect(text).not.toContain(phrase);
  });
});
