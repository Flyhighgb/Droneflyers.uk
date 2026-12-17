"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formObject, optText, uuid } from "@/lib/validation/common";
import { issues, writeContext } from "@/lib/guard";
import { JOB_STATUSES, NEEDS_DATE } from "@/lib/business";
import { parsePounds } from "@/lib/maintenance";
import { zonedToUtc } from "@/lib/time";
import type { FormState } from "@/lib/validation/auth";
import type { JobStatus } from "@/lib/supabase/types";

type Result = { ok?: boolean; error?: string };
const STATUS_VALUES = JOB_STATUSES.map((s) => s.value) as [JobStatus, ...JobStatus[]];
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").or(z.literal(""));
const time = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time.").or(z.literal(""));

const schema = z
  .object({
    id: z.string().optional(),
    title: z.string().trim().min(1, "Give the job a title.").max(160, "Use 160 characters or fewer."),
    customer_id: z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")).default(""),
    status: z.enum(STATUS_VALUES),
    start_date: date,
    start_time: time,
    end_date: date,
    end_time: time,
    lat: z.union([z.literal(""), z.coerce.number().min(-90).max(90)]),
    lon: z.union([z.literal(""), z.coerce.number().min(-180).max(180)]),
    location_label: optText(160),
    requirements: optText(6000),
    notes: optText(6000),
    quote: z.string().default(""),
  })
  .superRefine((v, ctx) => {
    if (v.start_date && !v.start_time) ctx.addIssue({ code: "custom", path: ["start_time"], message: "Add a start time." });
    if (!v.start_date && v.start_time) ctx.addIssue({ code: "custom", path: ["start_date"], message: "Add a start date." });
    if (v.end_date && !v.end_time) ctx.addIssue({ code: "custom", path: ["end_time"], message: "Add an end time." });
    if (!v.end_date && v.end_time) ctx.addIssue({ code: "custom", path: ["end_date"], message: "Add an end date." });
    if (v.end_date && !v.start_date) ctx.addIssue({ code: "custom", path: ["start_date"], message: "Add a start before an end." });
    if (NEEDS_DATE.includes(v.status) && !v.start_date) ctx.addIssue({ code: "custom", path: ["start_date"], message: "A scheduled job needs a start date." });
    if (v.start_date && v.start_time && v.end_date && v.end_time && zonedToUtc(v.end_date, v.end_time) <= zonedToUtc(v.start_date, v.start_time))
      ctx.addIssue({ code: "custom", path: ["end_time"], message: "The end must be after the start." });
    if (Number.isNaN(parsePounds(v.quote))) ctx.addIssue({ code: "custom", path: ["quote"], message: "Enter an amount like 450 or 450.00." });
  });

function refresh(id?: string) {
  revalidatePath("/app/jobs");
  if (id) revalidatePath(`/app/jobs/${id}`);
  revalidatePath("/app/customers", "layout");
}

export async function saveJob(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const droneIds = fd.getAll("drone_ids").filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x));
  const ctx = await writeContext("jobs");
  if ("error" in ctx) return { error: ctx.error, values: raw };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: issues(parsed.error), values: raw };
  const v = parsed.data;
  if (v.customer_id) {
    const { data } = await ctx.supabase.from("customers").select("id").eq("id", v.customer_id).eq("organisation_id", ctx.org).maybeSingle();
    if (!data) return { error: "Choose a customer from your list.", values: raw };
  }
  let drones: string[] = [];
  if (droneIds.length) {
    const { data } = await ctx.supabase.from("drones").select("id").eq("organisation_id", ctx.org).in("id", droneIds.slice(0, 20));
    drones = (data ?? []).map((d) => d.id);
  }
  const row = {
    title: v.title,
    customer_id: v.customer_id || null,
    status: v.status,
    scheduled_start: v.start_date && v.start_time ? zonedToUtc(v.start_date, v.start_time).toISOString() : null,
    scheduled_end: v.end_date && v.end_time ? zonedToUtc(v.end_date, v.end_time).toISOString() : null,
    latitude: v.lat === "" ? null : v.lat,
    longitude: v.lon === "" ? null : v.lon,
    location_label: v.lat === "" ? v.location_label : (v.location_label ?? "Job location"),
    drone_ids: drones,
    requirements: v.requirements,
    notes: v.notes,
    quote_pence: parsePounds(v.quote),
  };
  let jobId = v.id;
  if (jobId) {
    if (!uuid.safeParse(jobId).success) return { error: "Invalid job.", values: raw };
    const { data, error } = await ctx.supabase.from("jobs").update(row).eq("id", jobId).eq("organisation_id", ctx.org).select("id").maybeSingle();
    if (error || !data) return { error: "We couldn't save the job. Please try again.", values: raw };
  } else {
    const { data, error } = await ctx.supabase.from("jobs").insert({ ...row, organisation_id: ctx.org, created_by: ctx.ws.user.id }).select("id").single();
    if (error) return { error: "We couldn't create the job. Please try again.", values: raw };
    jobId = data.id;
  }
  refresh(jobId);
  redirect(`/app/jobs/${jobId}?saved=1`);
}

export async function setJobStatus(id: string, status: JobStatus): Promise<Result> {
  const ctx = await writeContext("jobs");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success || !STATUS_VALUES.includes(status)) return { error: "Invalid job." };
  const { data: job } = await ctx.supabase.from("jobs").select("scheduled_start").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!job) return { error: "That job no longer exists." };
  if (NEEDS_DATE.includes(status) && !job.scheduled_start) return { error: "Add a start date to the job before scheduling it." };
  const { error } = await ctx.supabase.from("jobs").update({ status }).eq("id", id);
  if (error) return { error: "We couldn't update the job." };
  refresh(id);
  return { ok: true };
}

export async function deleteJob(id: string): Promise<Result> {
  const ctx = await writeContext("jobs");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid job." };
  const { data: files } = await ctx.supabase.from("documents").select("id, file_path").eq("job_id", id).eq("organisation_id", ctx.org).not("file_path", "is", null);
  const { error } = await ctx.supabase.from("jobs").delete().eq("id", id).eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't delete the job." };
  // Uploaded deliverables belong to the job, so they go with it. Written documents are kept, unlinked.
  if (files?.length) {
    await ctx.supabase.storage.from("documents").remove(files.map((f) => f.file_path!));
    await ctx.supabase.from("documents").delete().in("id", files.map((f) => f.id));
  }
  refresh();
  revalidatePath("/app/documents");
  redirect("/app/jobs?deleted=1");
}
