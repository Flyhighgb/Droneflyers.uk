import { z } from "zod";
import type { DocumentKind, Json } from "@/lib/supabase/types";

/**
 * Document templates are ordered sections of fields. A document stores a
 * snapshot of the template it was created from, so editing a template later
 * never changes documents that already exist.
 */
export const FIELD_TYPES = [
  { value: "text", label: "Short text" },
  { value: "textarea", label: "Long text" },
  { value: "date", label: "Date" },
  { value: "number", label: "Number" },
  { value: "yesno", label: "Yes / No / N/A" },
  { value: "check", label: "Checkbox" },
  { value: "select", label: "Choice list" },
  { value: "risks", label: "Risk register" },
] as const;
export type FieldType = (typeof FIELD_TYPES)[number]["value"];

const fieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  label: z.string().trim().min(1, "Every field needs a label.").max(200),
  type: z.enum(FIELD_TYPES.map((t) => t.value) as [FieldType, ...FieldType[]]),
  help: z.string().trim().max(400).optional(),
  options: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
});
const sectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  title: z.string().trim().min(1, "Every section needs a title.").max(120),
  fields: z.array(fieldSchema).max(60),
});
export const templateSchema = z
  .array(sectionSchema)
  .min(1, "Add at least one section.")
  .max(30)
  .superRefine((sections, ctx) => {
    const seen = new Set<string>();
    sections.forEach((s, si) =>
      s.fields.forEach((f, fi) => {
        if (seen.has(f.id)) ctx.addIssue({ code: "custom", path: [si, "fields", fi, "id"], message: "Field ids must be unique." });
        seen.add(f.id);
        if (f.type === "select" && !(f.options && f.options.length >= 2)) ctx.addIssue({ code: "custom", path: [si, "fields", fi, "options"], message: `“${f.label}” needs at least two choices.` });
      }),
    );
    if (sections.every((s) => s.fields.length === 0)) ctx.addIssue({ code: "custom", path: [], message: "Add at least one field." });
  });

export type TemplateField = z.infer<typeof fieldSchema>;
export type TemplateSection = z.infer<typeof sectionSchema>;

export function parseTemplate(json: Json | unknown): TemplateSection[] {
  const r = templateSchema.safeParse(json);
  return r.success ? r.data : [];
}

export const DOCUMENT_KINDS: { value: DocumentKind; label: string; short: string }[] = [
  { value: "site_assessment", label: "Site assessment", short: "Site" },
  { value: "risk_assessment", label: "Risk assessment", short: "Risk" },
  { value: "preflight_checklist", label: "Pre-flight checklist", short: "Pre-flight" },
  { value: "operational_notes", label: "Operational notes", short: "Ops notes" },
  { value: "postflight_report", label: "Post-flight report", short: "Post-flight" },
  { value: "client_report", label: "Client report", short: "Client" },
  { value: "other", label: "Other", short: "Other" },
];
export const docKindLabel = (k: DocumentKind) => DOCUMENT_KINDS.find((x) => x.value === k)?.label ?? "Document";

export const TEMPLATE_DISCLAIMER =
  "Templates are generic starting points. They don't automatically meet every regulatory requirement and don't replace your own approved procedures or operations manual. Edit them to match how you operate.";

// ---------- Values ----------

export type RiskRow = { hazard: string; who: string; likelihood: number | null; severity: number | null; mitigation: string; residual_likelihood: number | null; residual_severity: number | null };
export type FieldValue = string | boolean | RiskRow[] | null;
export type DocumentValues = Record<string, FieldValue>;
export type DocumentContent = { schema: TemplateSection[]; values: DocumentValues; templateName?: string | null };

const score = z.union([z.number().int().min(1).max(5), z.null()]);
const riskRow = z.object({
  hazard: z.string().max(400).default(""),
  who: z.string().max(200).default(""),
  likelihood: score.default(null),
  severity: score.default(null),
  mitigation: z.string().max(1000).default(""),
  residual_likelihood: score.default(null),
  residual_severity: score.default(null),
});

export function parseContent(json: Json | unknown): DocumentContent {
  const o = (json && typeof json === "object" && !Array.isArray(json) ? json : {}) as Record<string, unknown>;
  const schema = parseTemplate(o.schema);
  const values = (o.values && typeof o.values === "object" ? o.values : {}) as DocumentValues;
  return { schema, values, templateName: typeof o.templateName === "string" ? o.templateName : null };
}

/** Clean submitted values against the document's schema. Unknown keys are dropped. */
export function sanitiseValues(schema: TemplateSection[], input: Record<string, unknown>): { values: DocumentValues; error?: string } {
  const values: DocumentValues = {};
  for (const s of schema)
    for (const f of s.fields) {
      const v = input[f.id];
      switch (f.type) {
        case "check":
          values[f.id] = v === true || v === "on" || v === "true";
          break;
        case "risks": {
          const r = z.array(riskRow).max(100).safeParse(v ?? []);
          if (!r.success) return { values, error: `“${f.label}” has invalid rows.` };
          values[f.id] = r.data.filter((x) => x.hazard.trim() || x.mitigation.trim());
          break;
        }
        case "yesno":
          values[f.id] = v === "yes" || v === "no" || v === "na" ? v : null;
          break;
        case "select":
          values[f.id] = typeof v === "string" && f.options?.includes(v) ? v : null;
          break;
        case "date":
          values[f.id] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
          break;
        case "number":
          values[f.id] = typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? String(Number(v)) : null;
          break;
        default: {
          const t = typeof v === "string" ? v.slice(0, f.type === "textarea" ? 8000 : 400) : "";
          values[f.id] = t.trim() === "" ? null : t;
        }
      }
    }
  return { values };
}

export function riskScore(l: number | null, s: number | null) {
  return l != null && s != null ? l * s : null;
}

/** Bands for the pilot's own L×S scores. Labels only; the judgement is the user's. */
export function riskBand(n: number | null): { label: string; tone: "ok" | "caution" | "danger" | "neutral" } {
  if (n == null) return { label: "Not scored", tone: "neutral" };
  if (n >= 15) return { label: `High (${n})`, tone: "danger" };
  if (n >= 8) return { label: `Medium (${n})`, tone: "caution" };
  return { label: `Low (${n})`, tone: "ok" };
}

/** Counts used for progress display: answered fields out of answerable ones. */
export function completion(c: DocumentContent) {
  let total = 0;
  let done = 0;
  for (const s of c.schema)
    for (const f of s.fields) {
      total++;
      const v = c.values[f.id];
      if (f.type === "check" ? v === true : Array.isArray(v) ? v.length > 0 : v != null && v !== "") done++;
    }
  return { total, done };
}

export function slugId(label: string, taken: Set<string>) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 32) || "field";
  let id = base;
  let i = 2;
  while (taken.has(id)) id = `${base}_${i++}`;
  return id;
}
