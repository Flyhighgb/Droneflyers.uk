import Link from "next/link";
import type { Metadata } from "next";
import { FileText, LayoutTemplate, Paperclip, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { ViewTabs } from "@/components/app/view-tabs";
import { FileUpload } from "@/components/app/file-upload";
import { getWorkspace } from "@/lib/workspace";
import { listDocuments } from "@/lib/data/business";
import { hasFeature, minTierFor } from "@/lib/plans";
import { DOCUMENT_KINDS, completion, docKindLabel, parseContent } from "@/lib/documents/schema";
import { formatUkTime } from "@/lib/time";
import type { DocumentKind } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Documents" };

const DESCRIPTION = "Site and risk assessments, checklists, operational notes and reports from editable templates, plus uploaded files.";

export default async function DocumentsPage({ searchParams }: PageProps<"/app/documents">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "documents"))
    return (
      <PageBody>
        <PageHeader title="Documents" description={DESCRIPTION} />
        <FeatureLocked title="Operational documents" plan={minTierFor("documents").name}>
          Fill in site assessments, risk assessments, pre- and post-flight records and client reports from templates you can edit, export them as PDF, and store files against jobs and aircraft.
        </FeatureLocked>
      </PageBody>
    );
  const archived = sp.view === "archived";
  const kind = DOCUMENT_KINDS.some((k) => k.value === sp.kind) ? (sp.kind as DocumentKind) : undefined;
  const { documents, error } = await listDocuments(ws, { kind, archived });
  const kindHref = (k?: string) => `/app/documents?${new URLSearchParams({ ...(archived ? { view: "archived" } : {}), ...(k ? { kind: k } : {}) })}`;

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Documents"
        description={DESCRIPTION}
        actions={
          <>
            <Button asChild size="sm" variant="secondary">
              <Link href="/app/documents/templates">
                <LayoutTemplate /> Templates
              </Link>
            </Button>
            {!demo && <FileUpload link={{}} label="Upload" />}
            {!demo && (
              <Button asChild size="sm">
                <Link href="/app/documents/new">
                  <Plus /> New document
                </Link>
              </Button>
            )}
          </>
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Deleted.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}

      <ViewTabs
        label="Document views"
        tabs={[
          { href: "/app/documents", label: "Current", on: !archived },
          { href: "/app/documents?view=archived", label: "Archived", on: archived },
        ]}
      />
      <div className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label="Filter by type">
        {[{ value: undefined, short: "All" }, ...DOCUMENT_KINDS].map((k) => (
          <Link
            key={k.short}
            role="listitem"
            href={kindHref(k.value)}
            aria-current={kind === k.value ? "true" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-[12.5px]",
              kind === k.value ? "border-brand/40 bg-brand-soft text-[#a9c3ff]" : "border-line-strong text-muted hover:text-ink",
            )}
          >
            {k.short}
          </Link>
        ))}
      </div>

      {documents.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={FileText}
            title={archived ? "Nothing archived" : kind ? `No ${docKindLabel(kind).toLowerCase()} documents` : "No documents yet"}
            description="Start a document from a template. You can link it to a job, mission or aircraft and export it as a PDF."
            action={
              !demo &&
              !archived && (
                <Button asChild size="sm">
                  <Link href={`/app/documents/new${kind ? `?kind=${kind}` : ""}`}>
                    <Plus /> New document
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <Card className="mt-4 divide-y divide-line">
          {documents.map((d) => {
            const isFile = !!d.file_path;
            const prog = isFile ? null : completion(parseContent(d.content));
            return (
              <Link key={d.id} href={`/app/documents/${d.id}`} className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:gap-4">
                <span className="flex min-w-0 flex-1 items-start gap-3">
                  {isFile ? <Paperclip className="mt-0.5 size-4 shrink-0 text-muted" /> : <FileText className="mt-0.5 size-4 shrink-0 text-muted" />}
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{d.title}</span>
                    <span className="text-[12.5px] text-muted">
                      {isFile ? "Uploaded file" : docKindLabel(d.kind)} · updated {formatUkTime(d.updated_at, { day: "numeric", month: "short", year: "numeric" })}
                      {prog && ` · ${prog.done}/${prog.total} answered`}
                    </span>
                  </span>
                </span>
                <Badge tone={d.status === "final" ? "ok" : "neutral"}>{d.status === "final" ? (isFile ? "File" : "Final") : d.status === "draft" ? "Draft" : "Archived"}</Badge>
              </Link>
            );
          })}
        </Card>
      )}
    </PageBody>
  );
}
