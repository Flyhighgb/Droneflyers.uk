import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { getWorkspace } from "@/lib/workspace";
import { getDemoDashboard } from "@/lib/demo/dataset";
import { createClient } from "@/lib/supabase/server";
import { refreshNotifications } from "@/lib/data/notifications";

// Every page here depends on the signed-in user.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · FlightDesk" },
  robots: { index: false, follow: false },
};

async function getBellItems(userId: string) {
  const supabase = await createClient();
  if (!supabase) return [];
  await refreshNotifications();
  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, href, read_at, created_at")
    .eq("user_id", userId)
    .eq("show_in_app", true)
    .order("created_at", { ascending: false })
    .limit(10);
  return data ?? [];
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ws = await getWorkspace();
  const items = ws.mode === "demo" ? getDemoDashboard().notifications : await getBellItems(ws.user.id);
  return (
    <AppFrame
      shell={{
        mode: ws.mode,
        user: ws.user,
        organisationName: ws.organisation?.name ?? "",
        tier: ws.tier,
        isPlatformAdmin: ws.isPlatformAdmin,
        unread: items.filter((n) => !n.read_at).length,
      }}
      notifications={items}
    >
      {children}
    </AppFrame>
  );
}
