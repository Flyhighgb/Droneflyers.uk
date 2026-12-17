import type { Metadata } from "next";
import { ModulePreview } from "@/components/app/module-preview";

export const metadata: Metadata = { title: "Jobs" };

export default function Page() {
  return <ModulePreview href="/app/jobs" />;
}
