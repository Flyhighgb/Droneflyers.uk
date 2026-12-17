import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Info, LayoutTemplate } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataBadge } from "@/components/ui/data-badge";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { getWorkspace } from "@/lib/workspace";
import { listTemplates } from "@/lib/data/business";
import { hasFeature, minTierFor } from "@/lib/plans";
import { DOCUMENT_KINDS, TEMPLATE_DISCLAIMER, docKindLabel, parseTemplate } from "@/lib/documents/schema";
import { formatUkTime } from "@/lib/time";
import { NewTemplateButton, TemplateRowActions } from "./template-controls";

export const metadata: Metadata = { title: "Document templates" };

export default async function TemplatesPage({ searchParams }: PageProps<"/app/documents/templates">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "documents"))
    return (
      <PageBody>
        <PageHeader title="Document templates" />
        <FeatureLocked title="Editable templates" plan={minTierFor("documents").name}>
          Customise the built-in templates or create your own to match your operations manual.
        </FeatureLocked>
      </PageBody>
    );
  const templates = await listTemplates(ws);
  const own = templates.filter((t) => !t.system);
  const built = templates.filter((t) => t.system);
  const canWrite = !demo;

  const row = (t: (typeof templates)[number]) => {
    const fields = parseTemplate(t.schema).reduce((n, s) => n + s.fields.length, 0);
    return (
      <div key={t.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
        <Link href={`/app/documents/templates/${t.id}`} className="min-w-0 flex-1 hover:text-ink">
          <span className="block truncate font-medium text-ink">{t.name}</span>
          <span className="text-[12.5px] text-muted">
            {docKindLabel(t.kind)} · {fields} field{fields === 1 ? "" : "s"}
            {!t.system && ` · version ${t.version}, updated ${formatUkTime(t.updated_at, { day: "numeric", month: "short", year: "numeric" })}`}
          </span>
        </Link>
        <span className="flex items-center gap-2">
          {t.system && <Badge>Built-in</Badge>}
          {canWrite && <TemplateRowActions id={t.id} system={t.system} />}
        </span>
      </div>
    );
  };

  return (
    <PageBody>
      <Link href="/app/documents" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Documents
      </Link>
      <PageHeader
        className="mt-4"
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Document templates"
        description="Built-in templates are read-only starting points. Customise a copy, or build your own, to match how you operate."
        actions={canWrite && <NewTemplateButton kinds={DOCUMENT_KINDS.map((k) => ({ value: k.value, label: k.label }))} />}
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Template deleted. Documents made from it are unchanged.</FormMessage>}
      <p className="mt-6 flex items-start gap-2 rounded-lg border border-line bg-surface-2/60 p-3 text-[12.5px] leading-relaxed text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-[#8fb3ff]" />
        {TEMPLATE_DISCLAIMER}
      </p>

      <section className="mt-6">
        <h2 className="mb-2 text-[12.5px] font-medium uppercase tracking-[0.08em] text-subtle">Your templates</h2>
        {own.length ? (
          <Card className="divide-y divide-line">{own.map(row)}</Card>
        ) : (
          <Card className="flex items-center gap-3 px-4 py-5 text-[13.5px] text-muted">
            <LayoutTemplate className="size-5 shrink-0 text-[#8fb3ff]" />
            No custom templates yet. Customise a built-in template below, or create a new one.
          </Card>
        )}
      </section>
      <section className="mt-6">
        <h2 className="mb-2 text-[12.5px] font-medium uppercase tracking-[0.08em] text-subtle">Built-in</h2>
        <Card className="divide-y divide-line">{built.map(row)}</Card>
      </section>
    </PageBody>
  );
}
