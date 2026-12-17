import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, FilePlus2, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { getTemplate } from "@/lib/data/business";
import { hasFeature } from "@/lib/plans";
import { DOCUMENT_KINDS, FIELD_TYPES, TEMPLATE_DISCLAIMER, docKindLabel, parseTemplate } from "@/lib/documents/schema";
import { TemplateEditor } from "../template-editor";
import { CopyTemplateButton } from "../template-controls";

export const metadata: Metadata = { title: "Template" };

export default async function TemplatePage({ params, searchParams }: PageProps<"/app/documents/templates/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const t = await getTemplate(ws, id);
  if (!t) notFound();
  const schema = parseTemplate(t.schema);
  const canWrite = !demo && hasFeature(ws.tier, "documents");
  const editable = canWrite && !t.system;
  const typeLabel = (v: string) => FIELD_TYPES.find((x) => x.value === v)?.label ?? v;

  return (
    <PageBody className="max-w-4xl">
      <Link href="/app/documents/templates" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Templates
      </Link>
      {sp.copied && <FormMessage tone="success" className="mt-4">Copied. This version is yours to edit.</FormMessage>}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{t.name}</h1>
            {t.system ? <Badge>Built-in</Badge> : <Badge tone="brand">Version {t.version}</Badge>}
            {demo && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 text-[14px] text-muted">{docKindLabel(t.kind)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && (
            <Button asChild size="sm" variant="secondary">
              <Link href={`/app/documents/new?template=${t.id}`}>
                <FilePlus2 /> Use template
              </Link>
            </Button>
          )}
          {canWrite && t.system && <CopyTemplateButton id={t.id} />}
        </div>
      </div>
      <p className="mt-5 flex items-start gap-2 rounded-lg border border-line bg-surface-2/60 p-3 text-[12.5px] leading-relaxed text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-[#8fb3ff]" />
        {t.system ? `Built-in templates can't be changed. Customise a copy to edit it. ${TEMPLATE_DISCLAIMER}` : TEMPLATE_DISCLAIMER}
      </p>
      <Card className="mt-5 p-5 sm:p-6">
        {editable ? (
          <TemplateEditor id={t.id} initial={{ name: t.name, kind: t.kind, schema }} kinds={DOCUMENT_KINDS.map((k) => ({ value: k.value, label: k.label }))} />
        ) : (
          <div className="space-y-6">
            {schema.map((s) => (
              <section key={s.id}>
                <h2 className="border-b border-line pb-2 text-[15px] font-semibold">{s.title}</h2>
                <ul className="mt-2 divide-y divide-line">
                  {s.fields.map((f) => (
                    <li key={f.id} className="flex flex-col gap-0.5 py-2 text-[13.5px] sm:flex-row sm:items-start sm:gap-4">
                      <span className="flex-1">
                        {f.label}
                        {f.help && <span className="block text-[12.5px] text-subtle">{f.help}</span>}
                        {f.options && <span className="block text-[12.5px] text-subtle">Choices: {f.options.join(", ")}</span>}
                      </span>
                      <span className="text-[12.5px] text-muted">{typeLabel(f.type)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>
    </PageBody>
  );
}
