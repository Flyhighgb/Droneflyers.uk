import { siteConfig } from "@/lib/env";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

/** PKCE callback for email verification, password recovery and magic links. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Behind the proxy the request origin is the container's own address (0.0.0.0:3000), so redirect to the public site URL.
  const origin = siteConfig.url;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createClient();

  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
