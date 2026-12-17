import Link from "next/link";
import type { Metadata } from "next";
import { BellOff, CheckCheck } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DataBadge } from "@/components/ui/data-badge";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { getDashboardData } from "@/lib/data/dashboard";
import { markAllNotificationsRead } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const ws = await getWorkspace();
  const { notifications, mode } = await getDashboardData(ws);
  const unread = notifications.filter((n) => !n.read_at).length;

  async function markAll() {
    "use server";
    await markAllNotificationsRead();
  }

  return (
    <PageBody className="max-w-3xl">
      <PageHeader
        eyebrow={mode === "demo" ? <DataBadge mode="demo" /> : undefined}
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up."}
        actions={
          <>
            {ws.mode === "live" && unread > 0 && (
              <form action={markAll}>
                <Button variant="secondary" size="sm" type="submit">
                  <CheckCheck /> Mark all as read
                </Button>
              </form>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link href="/app/settings#notifications">Preferences</Link>
            </Button>
          </>
        }
      />
      <Card className="mt-6">
        {notifications.length ? (
          <ul className="divide-y divide-line">
            {notifications.map((n) => (
              <li key={n.id}>
                <Link href={n.href ?? "/app"} className="flex gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02]">
                  <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.read_at ? "bg-white/10" : "bg-brand")} />
                  <span className="flex-1">
                    <span className="block text-[14px] font-medium">{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-[13px] text-muted">{n.body}</span>}
                  </span>
                  <span className="shrink-0 text-[12px] text-subtle">{formatDistanceToNowStrict(new Date(n.created_at), { addSuffix: true })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="We only notify you about real events: upcoming missions, maintenance falling due, battery thresholds, data warnings and billing changes."
          />
        )}
      </Card>
    </PageBody>
  );
}
