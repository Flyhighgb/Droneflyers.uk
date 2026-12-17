import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { ResetForm } from "./reset-form";
import { AuthUnavailable } from "@/components/app/auth-unavailable";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  if (!isSupabaseConfigured()) return <AuthUnavailable />;
  const { user } = await getUser();
  // The recovery link signs the user in via /auth/callback; without a session the link expired.
  if (!user) redirect("/forgot-password");
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Choose a new password</h1>
      <p className="mt-2 text-[14px] text-muted">For {user.email}</p>
      <ResetForm />
    </>
  );
}
