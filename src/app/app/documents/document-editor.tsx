"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { riskBand, riskScore, type DocumentValues, type FieldValue, type RiskRow, type TemplateField, type TemplateSection } from "@/lib/documents/schema";
import { cn } from "@/lib/utils";
import { saveDocument } from "./actions";

const EMPTY_RISK: RiskRow = { hazard: "", who: "", likelihood: null, severity: null, mitigation: "", residual_likelihood: null, residual_severity: null };

export function DocumentEditor({ id, title: initialTitle, schema, values: initial }: { id: string; title: string; schema: TemplateSection[]; values: DocumentValues }) {
  const [title, setTitle] = useState(initialTitle);
  const [values, setValues] = useState<DocumentValues>(initial);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (k: string, v: FieldValue) => {
    setValues((s) => ({ ...s, [k]: v }));
    setDirty(true);
  };
  const save = (finalise: boolean) =>
    start(async () => {
      const r = await saveDocument(id, { title, values, finalise });
      if (r.error) toast.error(r.error);
      else {
        toast.success(finalise ? "Marked as final" : "Draft saved");
        setDirty(false);
        router.refresh();
      }
    });

  return (
    <div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="doc-title">Title</Label>
        <Input
          id="doc-title"
          value={title}
          maxLength={160}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
        />
      </div>
      {schema.map((s) => (
        <section key={s.id} className="mt-8 border-t border-line pt-6">
          <h2 className="text-[15px] font-semibold">{s.title}</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {s.fields.map((f) => (
              <FieldInput key={f.id} field={f} value={values[f.id] ?? null} onChange={(v) => set(f.id, v)} />
            ))}
          </div>
        </section>
      ))}
      <div className="sticky bottom-0 -mx-5 mt-8 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <span className="mr-auto text-[12.5px] text-subtle" aria-live="polite">
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
        <Button variant="secondary" disabled={pending || !title.trim()} onClick={() => save(false)}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save draft
        </Button>
        <Button disabled={pending || !title.trim()} onClick={() => save(true)}>
          <CheckCircle2 /> Save and mark final
        </Button>
      </div>
    </div>
  );
}

function FieldInput({ field: f, value, onChange }: { field: TemplateField; value: FieldValue; onChange: (v: FieldValue) => void }) {
  const id = `f-${f.id}`;
  const wide = f.type === "textarea" || f.type === "risks" || f.type === "check";
  const label = (
    <>
      <Label htmlFor={id}>{f.label}</Label>
      {f.help && <p className="text-[12.5px] text-subtle">{f.help}</p>}
    </>
  );
  const str = typeof value === "string" ? value : "";
  switch (f.type) {
    case "check":
      return (
        <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1 text-[13.5px]", wide && "sm:col-span-2")}>
          <input id={id} type="checkbox" className="mt-0.5 size-4 accent-[#3d7cff]" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>
            <span className={cn(value === true ? "text-muted line-through decoration-white/25" : "text-ink-2")}>{f.label}</span>
            {f.help && <span className="block text-[12.5px] text-subtle">{f.help}</span>}
          </span>
        </label>
      );
    case "yesno":
      return (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-[13px] font-medium text-ink-2">{f.label}</legend>
          {f.help && <p className="-mt-1 mb-1 text-[12.5px] text-subtle">{f.help}</p>}
          <div className="inline-flex w-fit rounded-lg border border-line-strong bg-surface-2 p-0.5 text-[13px]">
            {(
              [
                ["yes", "Yes"],
                ["no", "No"],
                ["na", "N/A"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={value === v}
                onClick={() => onChange(value === v ? null : v)}
                className={cn("rounded-md px-3 py-1.5", value === v ? "bg-surface-3 text-ink shadow-card" : "text-muted hover:text-ink")}
              >
                {l}
              </button>
            ))}
          </div>
        </fieldset>
      );
    case "select":
      return (
        <div className="flex flex-col gap-1.5">
          {label}
          <NativeSelect id={id} value={str} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">Not answered</option>
            {f.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </NativeSelect>
        </div>
      );
    case "textarea":
      return (
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          {label}
          <Textarea id={id} rows={4} value={str} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "risks":
      return (
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <p className="text-[13px] font-medium text-ink-2">{f.label}</p>
          {f.help && <p className="text-[12.5px] text-subtle">{f.help}</p>}
          <RiskTable rows={Array.isArray(value) ? value : []} onChange={onChange} />
        </div>
      );
    default:
      return (
        <div className="flex flex-col gap-1.5">
          {label}
          <Input id={id} type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"} inputMode={f.type === "number" ? "decimal" : undefined} value={str} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
  }
}

function ScoreSelect({ value, onChange, label }: { value: number | null; onChange: (n: number | null) => void; label: string }) {
  return (
    <NativeSelect aria-label={label} className="h-9 w-[4.5rem] pr-7" value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">–</option>
      {[1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </NativeSelect>
  );
}

function RiskTable({ rows, onChange }: { rows: RiskRow[]; onChange: (v: RiskRow[]) => void }) {
  const update = (i: number, patch: Partial<RiskRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-3">
      {rows.map((r, i) => {
        const before = riskBand(riskScore(r.likelihood, r.severity));
        const after = riskBand(riskScore(r.residual_likelihood, r.residual_severity));
        return (
          <div key={i} className="rounded-xl border border-line bg-surface-2/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-subtle">Hazard {i + 1}</p>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove hazard ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`h-${i}`}>Hazard</Label>
                <Input id={`h-${i}`} value={r.hazard} maxLength={400} onChange={(e) => update(i, { hazard: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`w-${i}`}>Who might be harmed</Label>
                <Input id={`w-${i}`} value={r.who} maxLength={200} onChange={(e) => update(i, { who: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] text-muted">Likelihood</span>
                  <ScoreSelect label={`Hazard ${i + 1} likelihood`} value={r.likelihood} onChange={(n) => update(i, { likelihood: n })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] text-muted">Severity</span>
                  <ScoreSelect label={`Hazard ${i + 1} severity`} value={r.severity} onChange={(n) => update(i, { severity: n })} />
                </div>
                <Badge tone={before.tone} className="mb-2">
                  {before.label}
                </Badge>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] text-muted">Residual L</span>
                  <ScoreSelect label={`Hazard ${i + 1} residual likelihood`} value={r.residual_likelihood} onChange={(n) => update(i, { residual_likelihood: n })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] text-muted">Residual S</span>
                  <ScoreSelect label={`Hazard ${i + 1} residual severity`} value={r.residual_severity} onChange={(n) => update(i, { residual_severity: n })} />
                </div>
                <Badge tone={after.tone} className="mb-2">
                  {after.label}
                </Badge>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor={`m-${i}`}>Control measures</Label>
                <Textarea id={`m-${i}`} rows={2} value={r.mitigation} maxLength={1000} onChange={(e) => update(i, { mitigation: e.target.value })} />
              </div>
            </div>
          </div>
        );
      })}
      <Button type="button" variant="secondary" size="sm" disabled={rows.length >= 100} onClick={() => onChange([...rows, { ...EMPTY_RISK }])}>
        <Plus /> Add hazard
      </Button>
    </div>
  );
}
