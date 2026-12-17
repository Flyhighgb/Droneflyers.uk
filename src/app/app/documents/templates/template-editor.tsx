"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { FIELD_TYPES, slugId, type FieldType, type TemplateField, type TemplateSection } from "@/lib/documents/schema";
import type { DocumentKind } from "@/lib/supabase/types";
import { deleteTemplate, saveTemplate } from "../actions";

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function TemplateEditor({
  id,
  initial,
  kinds,
}: {
  id: string;
  initial: { name: string; kind: DocumentKind; schema: TemplateSection[] };
  kinds: { value: DocumentKind; label: string }[];
}) {
  const [name, setName] = useState(initial.name);
  const [kind, setKind] = useState<DocumentKind>(initial.kind);
  const [sections, setSections] = useState<TemplateSection[]>(initial.schema.length ? initial.schema : [{ id: "section_1", title: "Section 1", fields: [] }]);
  const [optionText, setOptionText] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.schema.flatMap((s) => s.fields.filter((f) => f.options).map((f) => [f.id, f.options!.join("\n")]))),
  );
  const [dirty, setDirty] = useState(false);
  const [del, setDel] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const allIds = () => new Set(sections.flatMap((s) => [s.id, ...s.fields.map((f) => f.id)]));
  const update = (fn: (s: TemplateSection[]) => TemplateSection[]) => {
    setSections(fn);
    setDirty(true);
  };
  const updateField = (si: number, fi: number, patch: Partial<TemplateField>) =>
    update((ss) => ss.map((s, i) => (i === si ? { ...s, fields: s.fields.map((f, j) => (j === fi ? { ...f, ...patch } : f)) } : s)));

  const save = () =>
    start(async () => {
      const schema = sections.map((s) => ({
        ...s,
        fields: s.fields.map((f) => {
          const out: TemplateField = { id: f.id, label: f.label, type: f.type, ...(f.help?.trim() ? { help: f.help.trim() } : {}) };
          if (f.type === "select") out.options = (optionText[f.id] ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
          return out;
        }),
      }));
      const r = await saveTemplate(id, { name, kind, schema });
      if (r.error) toast.error(r.error);
      else {
        toast.success("Template saved. New documents will use this version.");
        setDirty(false);
        router.refresh();
      }
    });

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="t-name">Template name</Label>
          <Input id="t-name" value={name} maxLength={120} onChange={(e) => { setName(e.target.value); setDirty(true); }} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="t-kind">Document type</Label>
          <NativeSelect id="t-kind" value={kind} onChange={(e) => { setKind(e.target.value as DocumentKind); setDirty(true); }}>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {sections.map((s, si) => (
        <section key={s.id} className="mt-6 rounded-xl border border-line bg-surface-2/40 p-4">
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor={`s-${s.id}`}>Section {si + 1} title</Label>
              <Input id={`s-${s.id}`} value={s.title} maxLength={120} onChange={(e) => update((ss) => ss.map((x, i) => (i === si ? { ...x, title: e.target.value } : x)))} />
            </div>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move section ${si + 1} up`} disabled={si === 0} onClick={() => update((ss) => move(ss, si, -1))}>
              <ArrowUp />
            </Button>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move section ${si + 1} down`} disabled={si === sections.length - 1} onClick={() => update((ss) => move(ss, si, 1))}>
              <ArrowDown />
            </Button>
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove section ${si + 1}`} disabled={sections.length === 1} onClick={() => update((ss) => ss.filter((_, i) => i !== si))}>
              <Trash2 />
            </Button>
          </div>

          <ul className="mt-4 space-y-3">
            {s.fields.map((f, fi) => (
              <li key={f.id} className="rounded-lg border border-line bg-surface p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`l-${f.id}`}>Field label</Label>
                    <Input id={`l-${f.id}`} value={f.label} maxLength={200} onChange={(e) => updateField(si, fi, { label: e.target.value })} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`t-${f.id}`}>Type</Label>
                    <NativeSelect id={`t-${f.id}`} value={f.type} onChange={(e) => updateField(si, fi, { type: e.target.value as FieldType })}>
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flex items-end gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${f.label || "field"} up`} disabled={fi === 0} onClick={() => update((ss) => ss.map((x, i) => (i === si ? { ...x, fields: move(x.fields, fi, -1) } : x)))}>
                      <ArrowUp />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${f.label || "field"} down`} disabled={fi === s.fields.length - 1} onClick={() => update((ss) => ss.map((x, i) => (i === si ? { ...x, fields: move(x.fields, fi, 1) } : x)))}>
                      <ArrowDown />
                    </Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${f.label || "field"}`} onClick={() => update((ss) => ss.map((x, i) => (i === si ? { ...x, fields: x.fields.filter((_, j) => j !== fi) } : x)))}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`h-${f.id}`}>Help text (optional)</Label>
                    <Input id={`h-${f.id}`} value={f.help ?? ""} maxLength={400} onChange={(e) => updateField(si, fi, { help: e.target.value })} />
                  </div>
                  {f.type === "select" && (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`o-${f.id}`}>Choices, one per line</Label>
                      <Textarea
                        id={`o-${f.id}`}
                        rows={3}
                        className="min-h-0"
                        value={optionText[f.id] ?? ""}
                        onChange={(e) => {
                          setOptionText((o) => ({ ...o, [f.id]: e.target.value }));
                          setDirty(true);
                        }}
                      />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="mt-3"
            disabled={s.fields.length >= 60}
            onClick={() => update((ss) => ss.map((x, i) => (i === si ? { ...x, fields: [...x.fields, { id: slugId("field", allIds()), label: "New field", type: "text" }] } : x)))}
          >
            <Plus /> Add field
          </Button>
        </section>
      ))}

      <Button type="button" variant="secondary" className="mt-4" disabled={sections.length >= 30} onClick={() => update((ss) => [...ss, { id: slugId("section", allIds()), title: `Section ${ss.length + 1}`, fields: [] }])}>
        <Plus /> Add section
      </Button>

      <div className="sticky bottom-0 -mx-5 mt-8 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button type="button" variant="ghost" className="mr-auto text-danger" onClick={() => setDel(true)}>
          <Trash2 /> Delete template
        </Button>
        <span className="text-[12.5px] text-subtle" aria-live="polite">
          {dirty ? "Unsaved changes" : "Saved"}
        </span>
        <Button disabled={pending || !name.trim()} onClick={save}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save template
        </Button>
      </div>
      <ConfirmDialog open={del} onOpenChange={setDel} title={`Delete ${initial.name}?`} description="Documents already made from this template keep their own copy of its fields." confirmLabel="Delete template" onConfirm={() => deleteTemplate(id)} />
    </div>
  );
}
