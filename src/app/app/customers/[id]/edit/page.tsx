import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { getCustomer } from "@/lib/data/business";
import { CustomerForm } from "../../customer-form";

export const metadata: Metadata = { title: "Edit customer" };

export default async function EditCustomerPage({ params }: PageProps<"/app/customers/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "customers")) redirect(`/app/customers/${id}`);
  const found = await getCustomer(ws, id);
  if (!found) notFound();
  const c = found.customer;
  const s = (x: string | null) => x ?? "";
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title={`Edit ${c.name}`} />
      <Card className="mt-6 p-5 sm:p-6">
        <CustomerForm
          initial={{ id: c.id, name: c.name, company: s(c.company), email: s(c.email), phone: s(c.phone), address_line1: s(c.address_line1), address_line2: s(c.address_line2), town: s(c.town), postcode: s(c.postcode), notes: s(c.notes) }}
        />
      </Card>
    </PageBody>
  );
}
