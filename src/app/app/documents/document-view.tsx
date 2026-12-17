import { CheckSquare, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { riskBand, riskScore, type DocumentValues, type TemplateSection } from "@/lib/documents/schema";
import { fmtDay } from "@/lib/batteries";

const YESNO: Record<string, string> = { yes: "Yes", no: "No", na: "N/A" };

export function DocumentView({ schema, values }: { schema: TemplateSection[]; values: DocumentValues }) {
  return (
    <div className="space-y-8">
      {schema.map((s) => (
        <section key={s.id}>
          <h2 className="border-b border-line pb-2 text-[15px] font-semibold">{s.title}</h2>
          <dl className="mt-3 space-y-3">
            {s.fields.map((f) => {
              const v = values[f.id];
              if (f.type === "check")
                return (
                  <div key={f.id} className="flex items-start gap-2.5 text-[13.5px]">
                    {v === true ? <CheckSquare className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Done" /> : <Square className="mt-0.5 size-4 shrink-0 text-subtle" aria-label="Not done" />}
                    <span className={v === true ? "text-ink-2" : "text-muted"}>{f.label}</span>
                  </div>
                );
              if (f.type === "risks") {
                const rows = Array.isArray(v) ? v : [];
                return (
                  <div key={f.id}>
                    <dt className="text-[12.5px] text-muted">{f.label}</dt>
                    {rows.length ? (
                      <dd className="mt-2 space-y-2">
                        {rows.map((r, i) => {
                          const b = riskBand(riskScore(r.likelihood, r.severity));
                          const a = riskBand(riskScore(r.residual_likelihood, r.residual_severity));
                          return (
                            <div key={i} className="rounded-lg border border-line p-3 text-[13.5px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{r.hazard || "Untitled hazard"}</span>
                                <Badge tone={b.tone}>Before: {b.label}</Badge>
                                <Badge tone={a.tone}>After: {a.label}</Badge>
                              </div>
                              {r.who && <p className="mt-1 text-[12.5px] text-muted">Who: {r.who}</p>}
                              {r.mitigation && <p className="mt-1 whitespace-pre-wrap text-ink-2">{r.mitigation}</p>}
                            </div>
                          );
                        })}
                      </dd>
                    ) : (
                      <dd className="mt-1 text-[13.5px] text-subtle">No hazards recorded.</dd>
                    )}
                  </div>
                );
              }
              const text = v == null || v === "" ? null : f.type === "yesno" ? YESNO[String(v)] : f.type === "date" ? fmtDay(String(v)) : String(v);
              return (
                <div key={f.id} className={f.type === "textarea" ? "" : "grid gap-1 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-4"}>
                  <dt className="text-[12.5px] text-muted">{f.label}</dt>
                  <dd className="whitespace-pre-wrap text-[13.5px] text-ink-2">{text ?? <span className="text-subtle">Not answered</span>}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
