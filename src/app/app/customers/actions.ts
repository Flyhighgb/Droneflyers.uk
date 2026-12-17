"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formObject, optText, uuid } from "@/lib/validation/common";
import { issues, writeContext } from "@/lib/guard";
import type { FormState } from "@/lib/validation/auth";

const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Enter the customer's name.").max(160, "Use 160 characters or fewer."),
  company: optText(160),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.")
    .transform((v) => (v === "" ? null : v)),
  phone: optText(40),
  address_line1: optText(160),
  address_line2: optText(160),
  town: optText(80),
  postcode: z
    .string()
    .trim()
    .toUpperCase()
    .max(10, "Enter a valid postcode.")
    .transform((v) => (v === "" ? null : v)),
  notes: optText(4000),
});

export async function saveCustomer(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const ctx = await writeContext("customers");
  if ("error" in ctx) return { error: ctx.error, values: raw };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: issues(parsed.error), values: raw };
  const { id, ...row } = parsed.data;
  let customerId = id;
  if (id) {
    if (!uuid.safeParse(id).success) return { error: "Invalid customer.", values: raw };
    const { data, error } = await ctx.supabase.from("customers").update(row).eq("id", id).eq("organisation_id", ctx.org).select("id").maybeSingle();
    if (error || !data) return { error: "We couldn't save the customer. Please try again.", values: raw };
  } else {
    const { data, error } = await ctx.supabase.from("customers").insert({ ...row, organisation_id: ctx.org, created_by: ctx.ws.user.id }).select("id").single();
    if (error) return { error: "We couldn't add the customer. Please try again.", values: raw };
    customerId = data.id;
  }
  revalidatePath("/app/customers");
  revalidatePath(`/app/customers/${customerId}`);
  const next = typeof raw.next === "string" && raw.next === "job" ? `/app/jobs/new?customer=${customerId}` : `/app/customers/${customerId}?saved=1`;
  redirect(next);
}

export async function deleteCustomer(id: string): Promise<{ error?: string }> {
  const ctx = await writeContext("customers");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid customer." };
  const { error } = await ctx.supabase.from("customers").delete().eq("id", id).eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't delete the customer." };
  revalidatePath("/app/customers");
  revalidatePath("/app/jobs");
  redirect("/app/customers?deleted=1");
}
