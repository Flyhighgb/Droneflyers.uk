import type { Metadata } from "next";
import { ModulePreview } from "@/components/app/module-preview";

export const metadata: Metadata = { title: "Customers" };

export default function Page() {
  return <ModulePreview href="/app/customers" />;
}
