"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formObject, uuid } from "@/lib/validation/common";
import { issues, writeContext, type WriteContext } from "@/lib/guard";
import { MAX_UPLOAD, UPLOAD_TYPES } from "@/lib/business";
import { DOCUMENT_KINDS, parseContent, parseTemplate, sanitiseValues, templateSchema } from "@/lib/documents/schema";
import type { DocumentKind, DocumentStatus, Json } from "@/lib/supabase/types";
import type { FormState } from "@/lib/validation/auth";

type Result = { ok?: boolean; error?: string };
const KINDS = DOCUMENT_KINDS.map((k) => k.value) as [DocumentKind, ...DocumentKind[]];
const optId = z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")).default("");

function refresh(id?: string, jobId?: string | null) {
  revalidatePath("/app/documents");
  if (id) revalidatePath(`/app/documents/${id}`);
  if (jobId) revalidatePath(`/app/jobs/${jobId}`);
  revalidatePath("/app/drones", "layout");
}

/** Check that linked job/mission/aircraft belong to this workspace. */
async function checkLinks(ctx: WriteContext, links: { job_id?: string; mission_id?: string; drone_id?: string }) {
  for (const [table, val] of [["jobs", links.job_id], ["missions", links.mission_id], ["drones", links.drone_id]] as const) {
    if (!val) continue;
    const { data } = await ctx.supabase.from(table).select("id").eq("id", val).eq("organisation_id", ctx.org).maybeSingle();
    if (!data) return false;
  }
  return true;
}

// ---------- Documents ----------

const createSchema = z.object({
  template_id: z.string().regex(/^[0-9a-f-]{36}$/i, "Choose a template."),
  title: z.string().trim().min(1, "Give the document a title.").max(160, "Use 160 characters or fewer."),
  job_id: optId,
  mission_id: optId,
  drone_id: optId,
});

export async function createDocument(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error, values: raw };
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: issues(parsed.error), values: raw };
  const v = parsed.data;
  const { data: t } = await ctx.supabase.from("document_templates").select("*").eq("id", v.template_id).maybeSingle();
  if (!t || (t.organisation_id && t.organisation_id !== ctx.org)) return { error: "That template isn't available.", values: raw };
  const schema = parseTemplate(t.schema);
  if (!schema.length) return { error: "That template has no fields yet. Edit it first.", values: raw };
  if (!(await checkLinks(ctx, v))) return { error: "Choose a job, mission and aircraft from your own lists.", values: raw };
  const { data, error } = await ctx.supabase
    .from("documents")
    .insert({
      organisation_id: ctx.org,
      created_by: ctx.ws.user.id,
      template_id: t.id,
      kind: t.kind,
      title: v.title,
      job_id: v.job_id || null,
      mission_id: v.mission_id || null,
      drone_id: v.drone_id || null,
      status: "draft",
      content: { schema, values: {}, templateName: t.name } as unknown as Json,
    })
    .select("id")
    .single();
  if (error) return { error: "We couldn't create the document. Please try again.", values: raw };
  refresh(data.id, v.job_id);
  redirect(`/app/documents/${data.id}`);
}

export async function saveDocument(id: string, input: { title: string; values: Record<string, unknown>; finalise?: boolean }): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid document." };
  const title = z.string().trim().min(1).max(160).safeParse(input.title);
  if (!title.success) return { error: "Give the document a title (up to 160 characters)." };
  const { data: doc } = await ctx.supabase.from("documents").select("content, status, job_id, file_path").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!doc || doc.file_path) return { error: "That document no longer exists." };
  if (doc.status !== "draft") return { error: "Reopen the document as a draft before editing it." };
  const content = parseContent(doc.content);
  const { values, error: bad } = sanitiseValues(content.schema, input.values ?? {});
  if (bad) return { error: bad };
  const { error } = await ctx.supabase
    .from("documents")
    .update({ title: title.data, content: { ...content, values } as unknown as Json, status: input.finalise ? "final" : "draft" })
    .eq("id", id);
  if (error) return { error: "We couldn't save the document." };
  refresh(id, doc.job_id);
  return { ok: true };
}

export async function setDocumentStatus(id: string, status: DocumentStatus): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success || !["draft", "final", "archived"].includes(status)) return { error: "Invalid document." };
  const { data, error } = await ctx.supabase.from("documents").update({ status }).eq("id", id).eq("organisation_id", ctx.org).select("job_id").maybeSingle();
  if (error || !data) return { error: "We couldn't update the document." };
  refresh(id, data.job_id);
  return { ok: true };
}

export async function deleteDocument(id: string): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid document." };
  const { data: doc } = await ctx.supabase.from("documents").select("file_path, job_id").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!doc) return { error: "That document no longer exists." };
  const { error } = await ctx.supabase.from("documents").delete().eq("id", id);
  if (error) return { error: "We couldn't delete the document." };
  if (doc.file_path) await ctx.supabase.storage.from("documents").remove([doc.file_path]);
  refresh(undefined, doc.job_id);
  redirect("/app/documents?deleted=1");
}

// ---------- Uploaded files (job deliverables, aircraft paperwork, other files) ----------
// The browser uploads straight to private storage; RLS requires the org path
// prefix and the Professional plan. The server then confirms the object exists
// and records it.

export type UploadLink = { job_id?: string; drone_id?: string };

function folderFor(org: string, link: UploadLink) {
  if (link.job_id) return `${org}/jobs/${link.job_id}`;
  if (link.drone_id) return `${org}/drones/${link.drone_id}/documents`;
  return `${org}/documents`;
}

const linkSchema = z.object({ job_id: z.string().regex(/^[0-9a-f-]{36}$/i).optional(), drone_id: z.string().regex(/^[0-9a-f-]{36}$/i).optional() });

export async function prepareUpload(link: UploadLink, type: string, size: number): Promise<{ path?: string; error?: string }> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  const l = linkSchema.safeParse(link);
  if (!l.success) return { error: "Invalid upload target." };
  const ext = UPLOAD_TYPES[type];
  if (!ext) return { error: "That file type isn't supported. Use PDF, images, CSV, TXT, ZIP, MP4, KML, DOCX or XLSX." };
  if (!Number.isInteger(size) || size < 1 || size > MAX_UPLOAD) return { error: "Files must be 50 MB or smaller." };
  if (!(await checkLinks(ctx, l.data))) return { error: "That job or aircraft no longer exists." };
  return { path: `${folderFor(ctx.org, l.data)}/${crypto.randomUUID()}.${ext}` };
}

const fileSchema = z.object({
  path: z.string().max(300),
  name: z.string().trim().min(1).max(160),
  type: z.string().max(120),
  size: z.number().int().min(1).max(MAX_UPLOAD),
  kind: z.enum(KINDS).default("other"),
});

export async function recordUpload(link: UploadLink, input: z.input<typeof fileSchema>): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  const l = linkSchema.safeParse(link);
  const v = fileSchema.safeParse(input);
  if (!l.success || !v.success) return { error: "That upload couldn't be recorded." };
  const { path, name, type, size, kind } = v.data;
  const folder = folderFor(ctx.org, l.data);
  if (!path.startsWith(`${folder}/`) || path.slice(folder.length + 1).includes("/") || path.includes("..")) return { error: "That upload couldn't be recorded." };
  const { data: listed } = await ctx.supabase.storage.from("documents").list(folder, { search: path.slice(folder.length + 1) });
  if (!listed?.length) return { error: "The file didn't finish uploading. Please try again." };
  const { error } = await ctx.supabase.from("documents").insert({
    organisation_id: ctx.org,
    created_by: ctx.ws.user.id,
    kind,
    title: name,
    job_id: l.data.job_id ?? null,
    drone_id: l.data.drone_id ?? null,
    file_path: path,
    status: "final",
    content: { file: { name, size, type } },
  });
  if (error) {
    await ctx.supabase.storage.from("documents").remove([path]);
    return { error: "We couldn't save the file record." };
  }
  refresh(undefined, l.data.job_id);
  return { ok: true };
}

export async function deleteUpload(id: string): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid file." };
  const { data: doc } = await ctx.supabase.from("documents").select("file_path, job_id").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!doc?.file_path) return { error: "That file no longer exists." };
  const { error } = await ctx.supabase.from("documents").delete().eq("id", id);
  if (error) return { error: "We couldn't delete the file." };
  await ctx.supabase.storage.from("documents").remove([doc.file_path]);
  refresh(undefined, doc.job_id);
  return { ok: true };
}

// ---------- Templates ----------

/** Copy a system or workspace template into an editable workspace template. */
export async function copyTemplate(id: string): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid template." };
  const { data: t } = await ctx.supabase.from("document_templates").select("*").eq("id", id).maybeSingle();
  if (!t || (t.organisation_id && t.organisation_id !== ctx.org)) return { error: "That template isn't available." };
  const { data, error } = await ctx.supabase
    .from("document_templates")
    .insert({ organisation_id: ctx.org, kind: t.kind, name: `${t.name}${t.organisation_id ? " (copy)" : ""}`.slice(0, 120), schema: t.schema })
    .select("id")
    .single();
  if (error) return { error: "We couldn't copy the template." };
  revalidatePath("/app/documents/templates");
  redirect(`/app/documents/templates/${data.id}?copied=1`);
}

export async function createTemplate(kind: DocumentKind): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!KINDS.includes(kind)) return { error: "Choose a document type." };
  const schema = [{ id: "section_1", title: "Section 1", fields: [{ id: "notes", label: "Notes", type: "textarea" }] }];
  const { data, error } = await ctx.supabase
    .from("document_templates")
    .insert({ organisation_id: ctx.org, kind, name: `New ${DOCUMENT_KINDS.find((k) => k.value === kind)!.label.toLowerCase()}`, schema })
    .select("id")
    .single();
  if (error) return { error: "We couldn't create the template." };
  revalidatePath("/app/documents/templates");
  redirect(`/app/documents/templates/${data.id}`);
}

const templateInput = z.object({
  name: z.string().trim().min(1, "Give the template a name.").max(120, "Use 120 characters or fewer."),
  kind: z.enum(KINDS),
  schema: templateSchema,
});

export async function saveTemplate(id: string, input: z.input<typeof templateInput>): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid template." };
  const v = templateInput.safeParse(input);
  if (!v.success) return { error: v.error.issues[0]?.message ?? "Check the template and try again." };
  const { data: t } = await ctx.supabase.from("document_templates").select("version, organisation_id").eq("id", id).maybeSingle();
  if (!t || t.organisation_id !== ctx.org) return { error: "Built-in templates can't be edited. Customise a copy instead." };
  const { error } = await ctx.supabase
    .from("document_templates")
    .update({ name: v.data.name, kind: v.data.kind, schema: v.data.schema as unknown as Json, version: t.version + 1 })
    .eq("id", id)
    .eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't save the template." };
  revalidatePath("/app/documents/templates");
  revalidatePath(`/app/documents/templates/${id}`);
  return { ok: true };
}

export async function deleteTemplate(id: string): Promise<Result> {
  const ctx = await writeContext("documents");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid template." };
  const { error, count } = await ctx.supabase.from("document_templates").delete({ count: "exact" }).eq("id", id).eq("organisation_id", ctx.org);
  if (error || !count) return { error: "We couldn't delete the template." };
  revalidatePath("/app/documents/templates");
  redirect("/app/documents/templates?deleted=1");
}
