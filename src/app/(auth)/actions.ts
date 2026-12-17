"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { siteConfig } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";
import {
  fieldErrors,
  forgotSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type FormState,
} from "@/lib/validation/auth";

const NOT_CONFIGURED: FormState = {
  error: "Accounts aren't switched on in this environment yet. Explore the demo workspace instead.",
};

async function clientKey(action: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return `${action}:${ip}`;
}

async function origin() {
  const h = await headers();
  const o = h.get("origin");
  return o && /^https?:\/\//.test(o) ? o : siteConfig.url;
}

const TOO_MANY: FormState = { error: "Too many attempts. Please wait a few minutes and try again." };

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: { email: raw.email } };
  if (!rateLimit(await clientKey("signin"), 10, 10 * 60_000).ok) return TOO_MANY;

  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed")
      return { error: "Please verify your email address first. Check your inbox for the link we sent.", values: { email: raw.email } };
    return { error: "That email and password combination didn't work.", values: { email: raw.email } };
  }
  redirect(safeNextPath(String(formData.get("next") ?? "")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    pilotType: String(formData.get("pilotType") ?? "recreational"),
    terms: formData.get("terms") ?? undefined,
  };
  const values = { fullName: raw.fullName, email: raw.email, pilotType: raw.pilotType };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  if (!rateLimit(await clientKey("signup"), 5, 60 * 60_000).ok) return TOO_MANY;

  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  // A plan picked on the pricing page continues to billing after sign-up.
  const next = safeNextPath(String(formData.get("next") ?? ""), "/app");
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`,
      data: { full_name: parsed.data.fullName, pilot_type: parsed.data.pilotType },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] }, values };
    return { error: "We couldn't create your account. Please try again.", values };
  }
  // Session present means email confirmation is disabled in Supabase.
  if (data.session) redirect(next === "/app" ? "/app?welcome=1" : next);
  redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse({ email: String(formData.get("email") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  if (!rateLimit(await clientKey("reset"), 5, 60 * 60_000).ok) return TOO_MANY;

  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  // Same response whether or not the account exists (prevents account enumeration).
  return { ok: true, message: "If an account exists for that email, we've sent a link to reset your password." };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Your reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you haven't used before." : "We couldn't update your password. Please try again." };
  redirect("/app?password=updated");
}

export async function resendVerification(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse({ email: String(formData.get("email") ?? "") });
  if (!parsed.success) return { error: "Enter the email address you signed up with." };
  if (!rateLimit(await clientKey("resend"), 3, 60 * 60_000).ok) return TOO_MANY;
  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  await supabase.auth.resend({ type: "signup", email: parsed.data.email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=/app` } });
  return { ok: true, message: "We've sent a new verification link if the account is waiting to be verified." };
}
