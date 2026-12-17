import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileDown, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { PageBody } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { fileMeta, getDocument, linkNames } from "@/lib/data/business";
import { hasFeature } from "@/lib/plans";
import { completion, docKindLabel, parseContent, TEMPLATE_DISCLAIMER } from "@/lib/documents/schema";
import { fileSize } from "@/lib/business";
import { formatUkTime } from "@/lib/time";
import { DocumentEditor } from "../document-editor";
import { DocumentView } from "../document-view";
import { DocumentMenu } from "../document-controls";

export const metadata: Metadata = { title: "Document" };

const STATUS = { draft: { label: "Draft", tone: "neutral" }, final: { label: "Final", tone: "ok" }, archived: { label: "Archived", tone: "neutral" } } as const;

export default async function DocumentPage({ params }: PageProps<"/app/documents/[id]">) {
  const { id } = await params;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const doc = await getDocument(ws, id);
  if (!doc) notFound();
  const links = await linkNames(ws, doc);
  const canWrite = !demo && hasFeature(ws.tier, "documents");
  const isFile = !!doc.file_path;
  const content = parseContent(doc.content);
  const prog = completion(content);
  const editing = canWrite && !isFile && doc.status === "draft";
  const file = isFile ? fileMeta(doc) : null;
  const st = STATUS[doc.status];

  return (
    <PageBody className="max-w-4xl">
      <Link href="/app/documents" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Documents
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{doc.title}</h1>
            <Badge tone={st.tone}>{st.label}</Badge>
            {demo && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13.5px] text-muted">
            <span>{isFile ? "Uploaded file" : docKindLabel(doc.kind)}</span>
            {content.templateName && !isFile && <span>Template: {content.templateName}</span>}
            {!isFile && (
              <span>
                {prog.done} of {prog.total} answered
              </span>
            )}
            <span>Updated {formatUkTime(doc.updated_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          </p>
          {(links.job || links.mission || links.drone) && (
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
              {links.job && (
                <Link href={`/app/jobs/${doc.job_id}`} className="text-[#8fb3ff] hover:text-cyan">
                  Job: {links.job}
                </Link>
              )}
              {links.mission && (
                <Link href={`/app/missions/${doc.mission_id}`} className="text-[#8fb3ff] hover:text-cyan">
                  Mission: {links.mission}
                </Link>
              )}
              {links.drone && (
                <Link href={`/app/drones/${doc.drone_id}`} className="text-[#8fb3ff] hover:text-cyan">
                  Aircraft: {links.drone}
                </Link>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isFile ? (
            !demo && (
              <Button asChild size="sm">
                <a href={`/app/documents/${doc.id}/file`}>
                  <Download /> Download
                </a>
              </Button>
            )
          ) : (
            <Button asChild size="sm" variant={editing ? "secondary" : "primary"}>
              <a href={`/app/documents/${doc.id}/pdf`}>
                <FileDown /> Export PDF
              </a>
            </Button>
          )}
          {canWrite && <DocumentMenu id={doc.id} title={doc.title} status={doc.status} isFile={isFile} />}
        </div>
      </div>

      {!isFile && (
        <p className="mt-5 flex items-start gap-2 rounded-lg border border-line bg-surface-2/60 p-3 text-[12.5px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-[#8fb3ff]" />
          {TEMPLATE_DISCLAIMER}
        </p>
      )}

      <Card className="mt-5 p-5 sm:p-6">
        {isFile && file ? (
          <dl className="space-y-2 text-[13.5px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">File name</dt>
              <dd className="break-all text-right">{file.name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Size</dt>
              <dd>{fileSize(file.size) || "Unknown"}</dd>
            </div>
          </dl>
        ) : editing ? (
          <DocumentEditor id={doc.id} title={doc.title} schema={content.schema} values={content.values} />
        ) : (
          <DocumentView schema={content.schema} values={content.values} />
        )}
      </Card>
    </PageBody>
  );
}
