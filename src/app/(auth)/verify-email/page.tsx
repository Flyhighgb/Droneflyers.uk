import Link from "next/link";
import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import { ResendForm } from "./resend-form";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : "";
  return (
    <div className="text-center">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-line-strong bg-surface-3 text-cyan shadow-card">
        <MailCheck className="size-6" strokeWidth={1.75} />
      </div>
      <h1 className="mt-6 text-[26px] font-semibold tracking-[-0.02em]">Check your inbox</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        We&apos;ve sent a verification link{email ? <> to <span className="text-ink">{email}</span></> : null}. Open it on this device to activate your account.
      </p>
      <div className="mt-8 text-left">
        <ResendForm email={email} />
      </div>
      <p className="mt-8 text-[13.5px] text-muted">
        Already verified?{" "}
        <Link href="/login" className="font-medium text-[#8fb3ff] hover:text-cyan">
          Log in
        </Link>
      </p>
    </div>
  );
}
