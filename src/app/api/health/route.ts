import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness check for containers and uptime monitors. Reveals no configuration. */
export function GET() {
  return NextResponse.json({ ok: true });
}
