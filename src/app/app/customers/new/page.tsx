import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage({ searchParams }: PageProps<"/app/customers/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "customers")) redirect("/app/customers");
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Add customer" description="Only a contact name is required." />
      <Card className="mt-6 p-5 sm:p-6">
        <CustomerForm next={sp.next === "job" ? "job" : undefined} initial={{ name: "", company: "", email: "", phone: "", address_line1: "", address_line2: "", town: "", postcode: "", notes: "" }} />
      </Card>
    </PageBody>
  );
}
