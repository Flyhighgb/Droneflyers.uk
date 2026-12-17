import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { FormMessage } from "@/components/ui/form-message";
import { AuthUnavailable } from "@/components/app/auth-unavailable";
import { isSupabaseConfigured } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined);
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Welcome back</h1>
      <p className="mt-2 text-[14px] text-muted">Log in to your FlightDesk account.</p>
      <div className="mt-8">
        {!isSupabaseConfigured() && <AuthUnavailable />}
        {sp.error === "link" && <FormMessage tone="error" className="mb-5">That link is invalid or has expired. Please try again.</FormMessage>}
        {sp.signedout && <FormMessage tone="success" className="mb-5">You&apos;ve been signed out.</FormMessage>}
        {sp.deleted && <FormMessage tone="success" className="mb-5">Your account has been deleted.</FormMessage>}
        <LoginForm next={next} />
      </div>
      <p className="mt-8 text-center text-[13.5px] text-muted">
        New to FlightDesk?{" "}
        <Link href="/signup" className="font-medium text-[#8fb3ff] hover:text-cyan">
          Create an account
        </Link>
      </p>
    </>
  );
}
