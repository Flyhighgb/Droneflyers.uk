import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Customer, DocumentKind, DocumentRow, DocumentTemplate, Job, JobStatus, Mission } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { DEMO_CUSTOMERS, DEMO_DOCUMENTS, DEMO_JOBS } from "@/lib/demo/dataset";
import { demoMissions } from "@/lib/data/missions";
import { SYSTEM_TEMPLATES } from "@/lib/documents/system-templates";

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

async function live(ws: Workspace) {
  if (ws.mode === "demo" || !ws.organisation) return null;
  const supabase = await createClient();
  return supabase ? { supabase, org: ws.organisation.id } : null;
}

// ---------- Customers ----------

export type CustomerListItem = Customer & { jobs: number; activeJobs: number; lastJob: string | null };

export async function listCustomers(ws: Workspace, q = ""): Promise<{ customers: CustomerListItem[]; error?: string }> {
  const term = q.trim().toLowerCase();
  const match = (c: Customer) => !term || [c.name, c.company, c.email, c.town, c.postcode].some((v) => v?.toLowerCase().includes(term));
  const decorate = (list: Customer[], jobs: Pick<Job, "customer_id" | "status" | "scheduled_start" | "created_at">[]) =>
    list.filter(match).map((c) => {
      const mine = jobs.filter((j) => j.customer_id === c.id);
      const dates = mine.map((j) => j.scheduled_start ?? j.created_at).sort();
      return { ...c, jobs: mine.length, activeJobs: mine.filter((j) => !["completed", "cancelled"].includes(j.status)).length, lastJob: dates.at(-1) ?? null };
    });
  if (ws.mode === "demo") return { customers: decorate(DEMO_CUSTOMERS, DEMO_JOBS) };
  const l = await live(ws);
  if (!l) return { customers: [] };
  const [c, j] = await Promise.all([
    l.supabase.from("customers").select("*").eq("organisation_id", l.org).order("name"),
    l.supabase.from("jobs").select("customer_id, status, scheduled_start, created_at").eq("organisation_id", l.org),
  ]);
  return { customers: decorate(c.data ?? [], j.data ?? []), error: c.error ? "We couldn't load your customers." : undefined };
}

export async function listCustomerOptions(ws: Workspace): Promise<{ id: string; name: string }[]> {
  const label = (c: Pick<Customer, "id" | "name" | "company">) => ({ id: c.id, name: c.company ? `${c.name} (${c.company})` : c.name });
  if (ws.mode === "demo") return DEMO_CUSTOMERS.map(label);
  const l = await live(ws);
  if (!l) return [];
  const { data } = await l.supabase.from("customers").select("id, name, company").eq("organisation_id", l.org).order("name");
  return (data ?? []).map(label);
}

export async function getCustomer(ws: Workspace, id: string): Promise<{ customer: Customer; jobs: Job[] } | null> {
  if (ws.mode === "demo") {
    const customer = DEMO_CUSTOMERS.find((c) => c.id === id);
    return customer ? { customer, jobs: sortJobs(DEMO_JOBS.filter((j) => j.customer_id === id)) } : null;
  }
  const l = await live(ws);
  if (!l || !isId(id)) return null;
  const { data: customer } = await l.supabase.from("customers").select("*").eq("id", id).eq("organisation_id", l.org).maybeSingle();
  if (!customer) return null;
  const { data: jobs } = await l.supabase.from("jobs").select("*").eq("customer_id", id).eq("organisation_id", l.org);
  return { customer, jobs: sortJobs(jobs ?? []) };
}

// ---------- Jobs ----------

export type JobView = "active" | "completed" | "all";
export type JobListItem = Job & { customerName: string | null };

const ACTIVE: JobStatus[] = ["enquiry", "quoted", "scheduled", "in_progress"];

function sortJobs<T extends Pick<Job, "scheduled_start" | "created_at">>(list: T[]) {
  return [...list].sort((a, b) => (b.scheduled_start ?? b.created_at).localeCompare(a.scheduled_start ?? a.created_at));
}

export async function listJobs(ws: Workspace, view: JobView = "active"): Promise<{ jobs: JobListItem[]; error?: string }> {
  const inView = (j: Job) => view === "all" || (view === "active" ? ACTIVE.includes(j.status) : !ACTIVE.includes(j.status));
  const order = (list: JobListItem[]) =>
    view === "active"
      ? [...list].sort((a, b) => (a.scheduled_start ?? "9999").localeCompare(b.scheduled_start ?? "9999") || a.created_at.localeCompare(b.created_at))
      : sortJobs(list);
  if (ws.mode === "demo") {
    const names = new Map(DEMO_CUSTOMERS.map((c) => [c.id, c.name]));
    return { jobs: order(DEMO_JOBS.filter(inView).map((j) => ({ ...j, customerName: (j.customer_id && names.get(j.customer_id)) || null }))) };
  }
  const l = await live(ws);
  if (!l) return { jobs: [] };
  let q = l.supabase.from("jobs").select("*").eq("organisation_id", l.org).limit(500);
  if (view !== "all") q = view === "active" ? q.in("status", ACTIVE) : q.in("status", ["completed", "cancelled"]);
  const [{ data, error }, customers] = await Promise.all([q, l.supabase.from("customers").select("id, name").eq("organisation_id", l.org)]);
  const names = new Map((customers.data ?? []).map((c) => [c.id, c.name]));
  return { jobs: order((data ?? []).map((j) => ({ ...j, customerName: (j.customer_id && names.get(j.customer_id)) || null }))), error: error ? "We couldn't load your jobs." : undefined };
}

export async function listJobOptions(ws: Workspace): Promise<{ id: string; name: string }[]> {
  const { jobs } = await listJobs(ws, "all");
  return jobs.map((j) => ({ id: j.id, name: j.customerName ? `${j.title} · ${j.customerName}` : j.title }));
}

export type JobFile = DocumentRow & { file: { name: string; size: number | null; type: string | null } };

export async function getJob(ws: Workspace, id: string): Promise<{ job: Job; customer: Customer | null; missions: Mission[]; documents: DocumentRow[]; files: JobFile[] } | null> {
  const split = (docs: DocumentRow[]) => ({
    documents: docs.filter((d) => !d.file_path),
    files: docs.filter((d) => d.file_path).map((d) => ({ ...d, file: fileMeta(d) })),
  });
  if (ws.mode === "demo") {
    const job = DEMO_JOBS.find((j) => j.id === id);
    if (!job) return null;
    return {
      job,
      customer: DEMO_CUSTOMERS.find((c) => c.id === job.customer_id) ?? null,
      missions: demoMissions().filter((m) => m.job_id === id),
      ...split(DEMO_DOCUMENTS.filter((d) => d.job_id === id)),
    };
  }
  const l = await live(ws);
  if (!l || !isId(id)) return null;
  const { data: job } = await l.supabase.from("jobs").select("*").eq("id", id).eq("organisation_id", l.org).maybeSingle();
  if (!job) return null;
  const [customer, missions, docs] = await Promise.all([
    job.customer_id ? l.supabase.from("customers").select("*").eq("id", job.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    l.supabase.from("missions").select("*").eq("job_id", id).order("scheduled_start"),
    l.supabase.from("documents").select("*").eq("job_id", id).neq("status", "archived").order("created_at", { ascending: false }),
  ]);
  return { job, customer: customer.data ?? null, missions: missions.data ?? [], ...split(docs.data ?? []) };
}

export function fileMeta(d: Pick<DocumentRow, "content" | "title">) {
  const c = (d.content && typeof d.content === "object" && !Array.isArray(d.content) ? d.content : {}) as Record<string, unknown>;
  const f = (c.file && typeof c.file === "object" ? c.file : {}) as Record<string, unknown>;
  return { name: typeof f.name === "string" ? f.name : d.title, size: typeof f.size === "number" ? f.size : null, type: typeof f.type === "string" ? f.type : null };
}

// ---------- Templates & documents ----------

export type TemplateItem = Pick<DocumentTemplate, "id" | "kind" | "name" | "schema" | "version" | "updated_at"> & { system: boolean };

export async function listTemplates(ws: Workspace): Promise<TemplateItem[]> {
  const system: TemplateItem[] = SYSTEM_TEMPLATES.map((t) => ({ ...t, schema: t.schema as unknown as DocumentTemplate["schema"], version: 1, updated_at: "2026-12-17T00:00:00Z", system: true }));
  if (ws.mode === "demo") return system;
  const l = await live(ws);
  if (!l) return system;
  const { data } = await l.supabase.from("document_templates").select("*").or(`organisation_id.is.null,organisation_id.eq.${l.org}`).order("name");
  if (!data) return system;
  return data.map((t) => ({ id: t.id, kind: t.kind, name: t.name, schema: t.schema, version: t.version, updated_at: t.updated_at, system: t.organisation_id === null }));
}

export async function getTemplate(ws: Workspace, id: string): Promise<TemplateItem | null> {
  return (await listTemplates(ws)).find((t) => t.id === id) ?? null;
}

export type DocumentFilter = { kind?: DocumentKind; jobId?: string; droneId?: string; missionId?: string; archived?: boolean };

export async function listDocuments(ws: Workspace, f: DocumentFilter = {}): Promise<{ documents: DocumentRow[]; error?: string }> {
  const keep = (d: DocumentRow) =>
    (f.archived ? d.status === "archived" : d.status !== "archived") &&
    (!f.kind || d.kind === f.kind) &&
    (!f.jobId || d.job_id === f.jobId) &&
    (!f.droneId || d.drone_id === f.droneId) &&
    (!f.missionId || d.mission_id === f.missionId);
  if (ws.mode === "demo") return { documents: DEMO_DOCUMENTS.filter(keep) };
  const l = await live(ws);
  if (!l) return { documents: [] };
  let q = l.supabase.from("documents").select("*").eq("organisation_id", l.org).order("updated_at", { ascending: false }).limit(500);
  q = f.archived ? q.eq("status", "archived") : q.neq("status", "archived");
  if (f.kind) q = q.eq("kind", f.kind);
  if (f.jobId && isId(f.jobId)) q = q.eq("job_id", f.jobId);
  if (f.droneId && isId(f.droneId)) q = q.eq("drone_id", f.droneId);
  if (f.missionId && isId(f.missionId)) q = q.eq("mission_id", f.missionId);
  const { data, error } = await q;
  return { documents: data ?? [], error: error ? "We couldn't load your documents." : undefined };
}

export async function getDocument(ws: Workspace, id: string): Promise<DocumentRow | null> {
  if (ws.mode === "demo") return DEMO_DOCUMENTS.find((d) => d.id === id) ?? null;
  const l = await live(ws);
  if (!l || !isId(id)) return null;
  const { data } = await l.supabase.from("documents").select("*").eq("id", id).eq("organisation_id", l.org).maybeSingle();
  return data;
}

/** Short-lived download link for an uploaded file. */
export async function signedFileUrl(ws: Workspace, path: string, download?: string) {
  const l = await live(ws);
  if (!l || !path.startsWith(`${l.org}/`)) return null;
  const { data } = await l.supabase.storage.from("documents").createSignedUrl(path, 300, download ? { download } : undefined);
  return data?.signedUrl ?? null;
}

/** Names for the job, mission and aircraft a document links to. */
export async function linkNames(ws: Workspace, d: Pick<DocumentRow, "job_id" | "mission_id" | "drone_id">) {
  if (ws.mode === "demo") {
    const { DEMO_DRONES } = await import("@/lib/demo/dataset");
    return {
      job: DEMO_JOBS.find((j) => j.id === d.job_id)?.title ?? null,
      mission: demoMissions().find((m) => m.id === d.mission_id)?.name ?? null,
      drone: (() => {
        const x = DEMO_DRONES.find((y) => y.id === d.drone_id);
        return x ? (x.nickname ?? `${x.manufacturer} ${x.model}`) : null;
      })(),
    };
  }
  const l = await live(ws);
  if (!l) return { job: null, mission: null, drone: null };
  const [j, m, dr] = await Promise.all([
    d.job_id ? l.supabase.from("jobs").select("title").eq("id", d.job_id).maybeSingle() : Promise.resolve({ data: null }),
    d.mission_id ? l.supabase.from("missions").select("name").eq("id", d.mission_id).maybeSingle() : Promise.resolve({ data: null }),
    d.drone_id ? l.supabase.from("drones").select("nickname, manufacturer, model").eq("id", d.drone_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return {
    job: j.data?.title ?? null,
    mission: m.data?.name ?? null,
    drone: dr.data ? (dr.data.nickname ?? `${dr.data.manufacturer} ${dr.data.model}`) : null,
  };
}

export async function listMissionOptions(ws: Workspace): Promise<{ id: string; name: string }[]> {
  if (ws.mode === "demo") return demoMissions().map((m) => ({ id: m.id, name: m.name }));
  const l = await live(ws);
  if (!l) return [];
  const { data } = await l.supabase.from("missions").select("id, name").eq("organisation_id", l.org).neq("status", "cancelled").order("scheduled_start", { ascending: false }).limit(200);
  return data ?? [];
}
