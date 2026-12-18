import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";
import { siteConfig } from "@/lib/env";

/** token_hash confirmation (used by custom Supabase email templates). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = siteConfig.url; // public URL, not the server's bind address
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next") ?? (type === "recovery" ? "/reset-password" : "/app"));
  const supabase = await createClient();

  if (tokenHash && type && supabase) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
