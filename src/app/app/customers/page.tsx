import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { getWorkspace } from "@/lib/workspace";
import { listCustomers } from "@/lib/data/business";
import { hasFeature, minTierFor } from "@/lib/plans";
import { fmtDay } from "@/lib/batteries";

export const metadata: Metadata = { title: "Customers" };

const DESCRIPTION = "Your clients, their contact details and the jobs you've done for them.";

export default async function CustomersPage({ searchParams }: PageProps<"/app/customers">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "customers"))
    return (
      <PageBody>
        <PageHeader title="Customers" description={DESCRIPTION} />
        <FeatureLocked title="Customer management" plan={minTierFor("customers").name}>
          Keep client details in one place, see each customer&apos;s job history, and link jobs, missions and reports to them.
        </FeatureLocked>
      </PageBody>
    );
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const { customers, error } = await listCustomers(ws, q);

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Customers"
        description={DESCRIPTION}
        actions={
          !demo && (
            <Button asChild size="sm">
              <Link href="/app/customers/new">
                <Plus /> Add customer
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Customer deleted. Their jobs were kept without a customer.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}
      <form action="/app/customers" className="relative mt-6 max-w-sm" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <Input name="q" defaultValue={q} placeholder="Search name, company, email, town" aria-label="Search customers" className="pl-9" />
      </form>

      {customers.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={Users}
            title={q ? "No matching customers" : "No customers yet"}
            description={q ? "Try a different search." : "Add a customer to start tracking jobs for them."}
            action={
              !demo &&
              !q && (
                <Button asChild size="sm">
                  <Link href="/app/customers/new">
                    <Plus /> Add customer
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[13.5px]">
            <thead className="text-[12px] text-subtle">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Customer</th>
                <th className="px-4 py-2.5 font-medium">Contact</th>
                <th className="px-4 py-2.5 text-right font-medium">Jobs</th>
                <th className="px-4 py-2.5 font-medium">Latest job</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <Link href={`/app/customers/${c.id}`} className="font-medium text-ink hover:text-[#8fb3ff]">
                      {c.name}
                    </Link>
                    {c.company && <span className="block text-[12px] text-muted">{c.company}</span>}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    <span className="block">{c.email ?? c.phone ?? "–"}</span>
                    {c.email && c.phone && <span className="block text-[12px] text-subtle">{c.phone}</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {c.jobs}
                    {c.activeJobs > 0 && <span className="block text-[12px] text-subtle">{c.activeJobs} active</span>}
                  </td>
                  <td className="px-4 py-3 text-muted">{c.lastJob ? fmtDay(c.lastJob) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </PageBody>
  );
}
