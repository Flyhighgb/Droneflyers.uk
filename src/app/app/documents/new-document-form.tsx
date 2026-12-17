"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createDocument } from "./actions";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import type { FormState } from "@/lib/validation/auth";

type Opt = { id: string; name: string };

export function NewDocumentForm({
  templates,
  jobs,
  missions,
  drones,
  initial,
}: {
  templates: { id: string; name: string; system: boolean; kindLabel: string }[];
  jobs: Opt[];
  missions: Opt[];
  drones: Opt[];
  initial: { template_id: string; job_id: string; mission_id: string; drone_id: string; title: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(createDocument, {});
  const v = (k: keyof typeof initial) => (state.values && k in state.values ? state.values[k] : initial[k]);
  const e = (k: string) => state.fieldErrors?.[k];
  const [template, setTemplate] = useState(v("template_id"));
  const [title, setTitle] = useState(v("title"));
  const [touched, setTouched] = useState(false);
  const jobName = jobs.find((j) => j.id === initial.job_id)?.name;
  const suggest = (tid: string) => {
    const t = templates.find((x) => x.id === tid);
    return t ? `${t.name}${jobName ? `: ${jobName.split(" · ")[0]}` : ""}`.slice(0, 160) : "";
  };
  const own = templates.filter((t) => !t.system);
  const built = templates.filter((t) => t.system);
  return (
    <form action={action} noValidate>
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}
      <FormSection title="Document" description="The template's fields are copied into the document, so later template edits don't change it.">
        <Field label="Template" htmlFor="template_id" error={e("template_id")}>
          <NativeSelect
            id="template_id"
            name="template_id"
            value={template}
            onChange={(ev) => {
              setTemplate(ev.target.value);
              if (!touched) setTitle(suggest(ev.target.value));
            }}
          >
            <option value="">Choose a template</option>
            {own.length > 0 && (
              <optgroup label="Your templates">
                {own.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.kindLabel})
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in templates">
              {built.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          </NativeSelect>
        </Field>
        <Field label="Title" htmlFor="title" error={e("title")}>
          <Input
            id="title"
            name="title"
            value={title}
            maxLength={160}
            onChange={(ev) => {
              setTitle(ev.target.value);
              setTouched(true);
            }}
          />
        </Field>
      </FormSection>
      <FormSection title="Links" description="Optional. Linked documents appear on the job, mission or aircraft.">
        <Field label="Job" htmlFor="job_id">
          <NativeSelect key={v("job_id")} id="job_id" name="job_id" defaultValue={v("job_id")}>
            <option value="">None</option>
            {jobs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Mission" htmlFor="mission_id">
          <NativeSelect key={v("mission_id")} id="mission_id" name="mission_id" defaultValue={v("mission_id")}>
            <option value="">None</option>
            {missions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Aircraft" htmlFor="drone_id">
          <NativeSelect key={v("drone_id")} id="drone_id" name="drone_id" defaultValue={v("drone_id")}>
            <option value="">None</option>
            {drones.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormSection>
      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href="/app/documents">Cancel</Link>
        </Button>
        <SubmitButton pendingText="Creating…">Create and start filling in</SubmitButton>
      </div>
    </form>
  );
}
