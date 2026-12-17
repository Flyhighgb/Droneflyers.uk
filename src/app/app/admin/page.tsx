import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { StatTile, ViewTabs } from "@/components/app/view-tabs";
import { requirePlatformAdmin } from "@/lib/admin/guard";
import { estimatedMrr, integrationHealth, type Health } from "@/lib/admin/health";
import { billingMissing } from "@/lib/billing/prices";
import { emailConfigured } from "@/lib/email/send";
import { PLANS, getPlan } from "@/lib/plans";
import { formatUkTime, nowMs } from "@/lib/time";
import type { AdminUserRow, PlanTier } from "@/lib/supabase/types";
import { grantComplimentary, revokeComplimentary } from "./actions";

export const metadata: Metadata = { title: "Admin" };

const TABS = ["overview", "users", "integrations", "audit"] as const;
type Tab = (typeof TABS)[number];

const MESSAGES: Record<string, { tone: "success" | "error"; text: string }> = {
  granted: { tone: "success", text: "Complimentary plan granted and recorded in the audit log." },
  revoked: { tone: "success", text: "Complimentary plan removed. The workspace is back on Free Flyer." },
  "has-stripe": { tone: "error", text: "That workspace has a paid Stripe subscription. Change it in Stripe instead." },
  "not-comp": { tone: "error", text: "That workspace doesn't have a complimentary plan." },
  invalid: { tone: "error", text: "That request wasn't valid." },
  failed: { tone: "error", text: "The change couldn't be saved. Nothing was changed." },
};

const HEALTH: Record<Health, { label: string; tone: "ok" | "caution" | "danger" | "neutral" }> = {
  healthy: { label: "Healthy", tone: "ok" },
  stale: { label: "Stale", tone: "caution" },
  failing: { label: "Failing", tone: "danger" },
  never_run: { label: "No successful run yet", tone: "caution" },
  not_configured: { label: "Not configured", tone: "neutral" },
};

const fmt = (v: string | null | undefined) => (v ? formatUkTime(v, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–");
const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function AdminPage({ searchParams }: PageProps<"/app/admin">) {
  const { db } = await requirePlatformAdmin();
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "overview";
  const msg = typeof sp.msg === "string" ? MESSAGES[sp.msg] : null;

  return (
    <PageBody>
      <PageHeader eyebrow={<Badge tone="danger">Platform admin</Badge>} title="Admin" description="Users, subscriptions, usage, integration health and the audit log. Visible only to platform administrators." />
      <ViewTabs label="Admin sections" tabs={TABS.map((t) => ({ href: `/app/admin?tab=${t}`, label: t[0].toUpperCase() + t.slice(1), on: t === tab }))} />
      <div className="mt-6 space-y-4">
        {msg && <FormMessage tone={msg.tone}>{msg.text}</FormMessage>}
        {!db ? (
          <FormMessage tone="error">The admin panel needs SUPABASE_SECRET_KEY on the server.</FormMessage>
        ) : tab === "overview" ? (
          <Overview db={db} />
        ) : tab === "users" ? (
          <Users db={db} q={typeof sp.q === "string" ? sp.q.slice(0, 100) : ""} />
        ) : tab === "integrations" ? (
          <Integrations db={db} />
        ) : (
          <Audit db={db} table={typeof sp.table === "string" ? sp.table : ""} />
        )}
      </div>
    </PageBody>
  );
}

type Db = NonNullable<Awaited<ReturnType<typeof requirePlatformAdmin>>["db"]>;

async function Overview({ db }: { db: Db }) {
  const [{ data: o }, { data: paid }] = await Promise.all([
    db.rpc("admin_overview"),
    db.from("subscriptions").select("tier, billing_interval").not("stripe_subscription_id", "is", null).in("status", ["active", "trialing", "past_due"]),
  ]);
  const ov = (o ?? {}) as { users?: number; users_30d?: number; active_7d?: number; paying?: number; past_due?: number; complimentary?: number; email_queue?: number; tiers?: Record<string, number>; usage?: Record<string, number> };
  const prices = Object.fromEntries(PLANS.map((p) => [p.tier, { monthly: p.monthly, annual: p.annual }]));
  const mrr = estimatedMrr(paid ?? [], prices);
  const u = ov.usage ?? {};
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Users" value={ov.users ?? 0} hint={`${ov.users_30d ?? 0} joined in 30 days`} />
        <StatTile label="Signed in, last 7 days" value={ov.active_7d ?? 0} />
        <StatTile label="Paying workspaces" value={ov.paying ?? 0} hint={`${ov.complimentary ?? 0} complimentary`} />
        <StatTile label="Estimated MRR" value={gbp(mrr)} hint="From list prices. Stripe has the actual figures." />
        <StatTile label="Payment failed" value={ov.past_due ?? 0} tone={ov.past_due ? "caution" : undefined} />
        <StatTile label="Emails waiting" value={ov.email_queue ?? 0} hint="Reminders not yet emailed (last 2 days)" />
        <StatTile label="Flights logged" value={u.flight_logs ?? 0} hint={`${u.flight_logs_30d ?? 0} in 30 days`} />
        <StatTile label="Flight checks, 30 days" value={u.flight_checks_30d ?? 0} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Workspaces by plan</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <table className="w-full text-[13.5px]">
              <caption className="sr-only">Workspaces by effective plan</caption>
              <tbody>
                {PLANS.map((p) => (
                  <tr key={p.tier} className="border-t border-line first:border-0">
                    <th scope="row" className="py-2 text-left font-normal text-muted">{p.name}</th>
                    <td className="py-2 text-right tabular-nums">{ov.tiers?.[p.tier] ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Records</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <table className="w-full text-[13.5px]">
              <caption className="sr-only">Total records</caption>
              <tbody>
                {[
                  ["Drones", u.drones],
                  ["Missions", u.missions],
                  ["Jobs", u.jobs],
                  ["Documents", u.documents],
                ].map(([k, v]) => (
                  <tr key={k} className="border-t border-line first:border-0">
                    <th scope="row" className="py-2 text-left font-normal text-muted">{k}</th>
                    <td className="py-2 text-right tabular-nums">{v ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function Users({ db, q }: { db: Db; q: string }) {
  const { data } = await db.rpc("admin_users", { search: q || null, max_rows: 200 });
  const users = (data ?? []) as AdminUserRow[];
  return (
    <>
      <form className="flex max-w-md gap-2" role="search">
        <input type="hidden" name="tab" value="users" />
        <label htmlFor="admin-q" className="sr-only">Search users</label>
        <Input id="admin-q" name="q" defaultValue={q} placeholder="Search by email or name" />
        <Button type="submit" variant="secondary">
          <Search /> Search
        </Button>
      </form>
      <p className="text-[12.5px] text-muted">{users.length === 200 ? "Showing the newest 200 matches." : `${users.length} user${users.length === 1 ? "" : "s"}.`}</p>
      <div className="space-y-3">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">
                  {u.email} {u.is_admin && <Badge tone="danger">Admin</Badge>}
                </p>
                <p className="text-[12.5px] text-muted">
                  {u.full_name ?? "No name"} · joined {fmt(u.created_at)} · last sign-in {fmt(u.last_sign_in_at)} · {u.drones} drones · {u.flight_logs} flights
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone="brand">{getPlan(u.tier as PlanTier).short}</Badge>
                  {u.status !== "active" && <Badge tone="caution">{u.status.replace("_", " ")}</Badge>}
                  {u.complimentary && <Badge tone="cyan">Complimentary</Badge>}
                  {u.stripe_customer_id && <Badge>Stripe customer</Badge>}
                </div>
              </div>
              {u.organisation_id &&
                (u.complimentary ? (
                  <form action={revokeComplimentary}>
                    <input type="hidden" name="organisation_id" value={u.organisation_id} />
                    <SubmitButton size="sm" variant="danger-outline">Remove complimentary plan</SubmitButton>
                  </form>
                ) : (
                  <form action={grantComplimentary} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="organisation_id" value={u.organisation_id} />
                    <label className="sr-only" htmlFor={`tier-${u.id}`}>Plan to grant</label>
                    <select id={`tier-${u.id}`} name="tier" defaultValue="pro" className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2 text-[13px]">
                      {PLANS.filter((p) => p.tier !== "free").map((p) => (
                        <option key={p.tier} value={p.tier}>{p.short}</option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor={`note-${u.id}`}>Reason</label>
                    <Input id={`note-${u.id}`} name="note" placeholder="Reason (optional)" className="h-8 w-44 text-[13px]" maxLength={500} />
                    <SubmitButton size="sm" variant="secondary">Grant free plan</SubmitButton>
                  </form>
                ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

async function Integrations({ db }: { db: Db }) {
  const [{ data: rows }, { data: events }] = await Promise.all([
    db.from("integration_status").select("*").order("label"),
    db.from("stripe_events").select("id, type, processed_at").order("processed_at", { ascending: false }).limit(15),
  ]);
  const now = nowMs();
  const missing = billingMissing();
  const env = [
    { k: "Stripe billing", ok: missing.length === 0, note: missing.length ? `Missing: ${missing.join(", ")}` : "Keys and prices set" },
    { k: "Email (SMTP)", ok: emailConfigured(), note: emailConfigured() ? "SMTP set" : "Set SMTP_URL (or SMTP_HOST) and EMAIL_FROM" },
    { k: "Scheduled job secret", ok: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16), note: "CRON_SECRET, at least 16 characters" },
    { k: "Weather provider", ok: Boolean(process.env.WEATHER_PROVIDER), note: process.env.WEATHER_PROVIDER ?? "WEATHER_PROVIDER not set" },
  ];
  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-[15px]">Integration health</CardTitle>
            <CardDescription>From recorded successes and failures. Stale means no success within the expected interval.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto pt-2">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead className="text-left text-[12px] text-muted">
              <tr>
                <th className="py-2 font-normal">Integration</th>
                <th className="py-2 font-normal">Status</th>
                <th className="py-2 font-normal">Last success</th>
                <th className="py-2 font-normal">Last error</th>
              </tr>
            </thead>
            <tbody>
              {(rows ?? []).map((r) => {
                const h = HEALTH[integrationHealth(r, now)];
                return (
                  <tr key={r.key} className="border-t border-line align-top">
                    <td className="py-2.5 pr-3">{r.label}</td>
                    <td className="py-2.5 pr-3"><Badge tone={h.tone}>{h.label}</Badge></td>
                    <td className="py-2.5 pr-3 tabular-nums text-ink-2">{fmt(r.last_success_at)}</td>
                    <td className="py-2.5 text-ink-2">{r.last_error ? <span className="break-words">{fmt(r.last_error_at)}: {r.last_error}</span> : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader><CardTitle className="text-[15px]">Server configuration</CardTitle></CardHeader>
          <CardContent className="space-y-2 pt-4 text-[13px]">
            {env.map((e) => (
              <div key={e.k} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p>{e.k}</p>
                  <p className="break-words text-[12px] text-muted">{e.note}</p>
                </div>
                <Badge tone={e.ok ? "ok" : "neutral"}>{e.ok ? "Set" : "Not set"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-[15px]">Recent Stripe events</CardTitle></CardHeader>
          <CardContent className="pt-4 text-[13px]">
            {events?.length ? (
              <ul className="space-y-1.5">
                {events.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span className="truncate">{e.type}</span>
                    <span className="shrink-0 tabular-nums text-muted">{fmt(e.processed_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">No Stripe events received yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

const AUDIT_TABLES = ["subscriptions", "memberships", "drones", "batteries", "maintenance_records", "flight_logs", "missions", "flight_checks", "customers", "jobs", "documents", "flight_locations"];

async function Audit({ db, table }: { db: Db; table: string }) {
  let query = db.from("audit_logs").select("id, organisation_id, actor_id, action, table_name, record_id, created_at").order("created_at", { ascending: false }).limit(100);
  if (AUDIT_TABLES.includes(table)) query = query.eq("table_name", table);
  const [{ data: logs }, { data: users }] = await Promise.all([query, db.rpc("admin_users", { search: null, max_rows: 500 })]);
  const email = new Map(((users ?? []) as AdminUserRow[]).map((u) => [u.id, u.email]));
  return (
    <>
      <nav aria-label="Filter by table" className="flex flex-wrap gap-1.5 text-[12.5px]">
        {["", ...AUDIT_TABLES].map((t) => (
          <Link key={t || "all"} href={`/app/admin?tab=audit${t ? `&table=${t}` : ""}`} aria-current={table === t ? "page" : undefined} className={table === t ? "rounded-full border border-brand/50 bg-brand-soft px-2.5 py-1 text-ink" : "rounded-full border border-line px-2.5 py-1 text-muted hover:text-ink"}>
            {t ? t.replace("_", " ") : "All"}
          </Link>
        ))}
      </nav>
      <Card>
        <CardContent className="overflow-x-auto pt-2">
          <table className="w-full min-w-[640px] text-[13px]">
            <caption className="sr-only">Latest 100 audit log entries</caption>
            <thead className="text-left text-[12px] text-muted">
              <tr>
                <th className="py-2 font-normal">When</th>
                <th className="py-2 font-normal">Who</th>
                <th className="py-2 font-normal">Action</th>
                <th className="py-2 font-normal">Record</th>
              </tr>
            </thead>
            <tbody>
              {(logs ?? []).map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="py-2 pr-3 tabular-nums text-ink-2">{fmt(l.created_at)}</td>
                  <td className="py-2 pr-3">{l.actor_id ? (email.get(l.actor_id) ?? l.actor_id.slice(0, 8)) : <span className="text-muted">System</span>}</td>
                  <td className="py-2 pr-3">{l.action.replace(/_/g, " ")} <span className="text-muted">{l.table_name.replace("_", " ")}</span></td>
                  <td className="py-2 font-mono text-[12px] text-muted">{l.record_id?.slice(0, 8) ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!logs?.length && <p className="py-6 text-center text-[13px] text-muted">No audit entries yet.</p>}
        </CardContent>
      </Card>
    </>
  );
}
