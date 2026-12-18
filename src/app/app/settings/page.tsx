import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { BETA_ALL_FEATURES_FREE, getPlan, formatPrice, planLabel } from "@/lib/plans";
import { DeleteAccount, NotificationPrefsForm, PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Settings" };

function Section({ id, title, description, children, aside }: { id: string; title: string; description: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader>
        <div>
          <CardTitle className="text-[15px]">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {aside}
      </CardHeader>
      <CardContent className="pt-5">{children}</CardContent>
    </Card>
  );
}

export default async function SettingsPage() {
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const plan = getPlan(ws.tier);
  const p = ws.profile;

  return (
    <PageBody className="max-w-4xl">
      <PageHeader title="Settings" description="Your profile, security, plan and notification preferences." />
      <nav aria-label="Settings sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line text-[13px]">
        {[
          ["#profile", "Profile"],
          ["#security", "Security"],
          ["#plan", "Plan"],
          ["#notifications", "Notifications"],
          ["#danger", "Delete account"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-muted hover:border-line-strong hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      {demo && (
        <FormMessage tone="info" className="mt-6">
          You&apos;re in the demo workspace, so changes can&apos;t be saved.
        </FormMessage>
      )}
      <div className="mt-6 space-y-4">
        <Section id="profile" title="Profile" description="Shown on your records and reports.">
          <ProfileForm
            disabled={demo}
            initial={{
              fullName: ws.user.name,
              pilotType: p?.pilot_type ?? "recreational",
              flyerId: p?.flyer_id ?? "",
              operatorId: p?.operator_id ?? "",
              timezone: p?.timezone ?? "Europe/London",
            }}
          />
        </Section>

        <Section id="security" title="Security" description={`Signed in as ${ws.user.email}`}>
          <PasswordForm disabled={demo} />
        </Section>

        <Section id="plan" title="Plan and billing" description="Your current subscription." aside={<Badge tone="brand">{planLabel(ws.tier)}</Badge>}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[24px] font-semibold tabular-nums">
                {BETA_ALL_FEATURES_FREE ? "£0" : formatPrice(plan.monthly)}
                <span className="ml-1 text-[13px] font-normal text-muted">{!BETA_ALL_FEATURES_FREE && plan.monthly ? "/ month" : ""}</span>
              </p>
              <p className="mt-1 text-[13px] text-muted">{BETA_ALL_FEATURES_FREE ? "Every feature is free while FlightDesk is in beta." : plan.features.slice(0, 3).join(" · ")}</p>
              {ws.subscription?.status === "past_due" && <p className="mt-2 text-[13px] text-caution">Your last payment failed. Please update your payment method.</p>}
            </div>
            <Button asChild variant="secondary">
              <Link href="/app/settings/billing">{ws.tier === "free" && !BETA_ALL_FEATURES_FREE ? "Upgrade" : "Plan and billing"}</Link>
            </Button>
          </div>
        </Section>

        <Section id="notifications" title="Notifications" description="Choose how we contact you. We only notify you about real events.">
          <NotificationPrefsForm disabled={demo} prefs={(p?.notification_prefs as Record<string, { email?: boolean; inApp?: boolean }>) ?? {}} />
        </Section>

        <Section id="danger" title="Delete account" description="Permanently delete your account and personal workspace.">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-lg text-[13.5px] text-muted">You&apos;ll be asked for your password. This can&apos;t be undone.</p>
            <DeleteAccount disabled={demo} />
          </div>
        </Section>
      </div>
    </PageBody>
  );
}
