"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import type { FormState } from "@/lib/validation/auth";
import { changePassword, deleteAccount, updateNotificationPrefs, updateProfile } from "./actions";

function useToastOnSuccess(state: FormState) {
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
}

const TIMEZONES = ["Europe/London", "Europe/Dublin", "Europe/Paris", "Europe/Berlin", "America/New_York", "Australia/Sydney"];

export function ProfileForm({ initial, disabled }: { initial: { fullName: string; pilotType: string; flyerId: string; operatorId: string; timezone: string }; disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateProfile, {});
  useToastOnSuccess(state);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {state.error && <FormMessage tone="error" className="sm:col-span-2">{state.error}</FormMessage>}
      <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName}>
        <Input id="fullName" name="fullName" defaultValue={initial.fullName} autoComplete="name" disabled={disabled} />
      </Field>
      <Field label="I fly" htmlFor="pilotType">
        <NativeSelect id="pilotType" name="pilotType" defaultValue={initial.pilotType} disabled={disabled}>
          <option value="recreational">Recreationally</option>
          <option value="professional">Professionally</option>
        </NativeSelect>
      </Field>
      <Field label="Flyer ID" htmlFor="flyerId" hint="From the CAA after passing the theory test." error={state.fieldErrors?.flyerId}>
        <Input id="flyerId" name="flyerId" defaultValue={initial.flyerId} disabled={disabled} autoComplete="off" />
      </Field>
      <Field label="Operator ID" htmlFor="operatorId" hint="Displayed on your aircraft." error={state.fieldErrors?.operatorId}>
        <Input id="operatorId" name="operatorId" defaultValue={initial.operatorId} disabled={disabled} autoComplete="off" />
      </Field>
      <Field label="Time zone" htmlFor="timezone">
        <NativeSelect id="timezone" name="timezone" defaultValue={initial.timezone} disabled={disabled}>
          {TIMEZONES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex items-end sm:justify-end">
        <SubmitButton pendingText="Saving…" disabled={disabled}>
          Save profile
        </SubmitButton>
      </div>
    </form>
  );
}

export function PasswordForm({ disabled }: { disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(changePassword, {});
  const formRef = useRef<HTMLFormElement>(null);
  useToastOnSuccess(state);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-3" noValidate>
      {state.error && <FormMessage tone="error" className="sm:col-span-3">{state.error}</FormMessage>}
      <Field label="Current password" htmlFor="current" error={state.fieldErrors?.current}>
        <Input id="current" name="current" type="password" autoComplete="current-password" disabled={disabled} />
      </Field>
      <Field label="New password" htmlFor="password" error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" disabled={disabled} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" disabled={disabled} />
      </Field>
      <div className="sm:col-span-3 flex justify-end">
        <SubmitButton variant="secondary" pendingText="Updating…" disabled={disabled}>
          Change password
        </SubmitButton>
      </div>
    </form>
  );
}

const NOTIFY = [
  { k: "mission_upcoming", t: "Upcoming missions", d: "The day before a planned mission." },
  { k: "weather_change", t: "Weather changes", d: "When the forecast for a planned mission changes materially." },
  { k: "maintenance_due", t: "Maintenance reminders", d: "When maintenance falls due or becomes overdue." },
  { k: "battery_maintenance", t: "Battery maintenance", d: "When a battery reaches a cycle or condition threshold." },
  { k: "data_warning", t: "Data warnings", d: "When aviation or weather data used in your plans is stale or unavailable." },
  { k: "job_reminder", t: "Job reminders", d: "Business Hub job dates and follow-ups." },
  { k: "subscription", t: "Subscription and billing", d: "Plan changes, renewals and payment problems." },
];

export function NotificationPrefsForm({ prefs, disabled }: { prefs: Record<string, { email?: boolean; inApp?: boolean }>; disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateNotificationPrefs, {});
  useToastOnSuccess(state);
  return (
    <form action={action}>
      {state.error && <FormMessage tone="error" className="mb-4">{state.error}</FormMessage>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-[13.5px]">
          <thead className="text-[12px] text-subtle">
            <tr className="border-b border-line">
              <th className="pb-2.5 font-medium">Notification</th>
              <th className="w-20 pb-2.5 text-center font-medium">In app</th>
              <th className="w-20 pb-2.5 text-center font-medium">Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {NOTIFY.map((n) => {
              const p = prefs[n.k] ?? {};
              return (
                <tr key={n.k}>
                  <td className="py-3">
                    <p className="font-medium text-ink">{n.t}</p>
                    <p className="text-[12.5px] text-muted">{n.d}</p>
                  </td>
                  <td className="text-center">
                    <input type="checkbox" name={`${n.k}.inApp`} defaultChecked={p.inApp ?? true} disabled={disabled} className="size-4 accent-[var(--color-brand)]" aria-label={`${n.t} in app`} />
                  </td>
                  <td className="text-center">
                    <input type="checkbox" name={`${n.k}.email`} defaultChecked={p.email ?? n.k === "subscription"} disabled={disabled} className="size-4 accent-[var(--color-brand)]" aria-label={`${n.t} by email`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12.5px] text-subtle">Email reminders are sent when an email server is configured for this service. In-app reminders always work.</p>
      <div className="mt-4 flex justify-end">
        <SubmitButton variant="secondary" pendingText="Saving…" disabled={disabled}>
          Save preferences
        </SubmitButton>
      </div>
    </form>
  );
}

export function DeleteAccount({ disabled }: { disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(deleteAccount, {});
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="danger-outline" disabled={disabled}>
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent title="Delete your account?" description="This permanently deletes your account, your personal workspace and every record in it. It can't be undone.">
        <form action={action} className="space-y-4 p-5" noValidate>
          <div className="flex gap-3 rounded-lg border border-danger/25 bg-danger-soft p-3 text-[13px] text-[#fca5a5]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Drones, flight logs, flight checks, missions and documents in your personal workspace will be deleted. Export anything you need first.
          </div>
          {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
          <Field label="Your password" htmlFor="del-password" error={state.fieldErrors?.password}>
            <Input id="del-password" name="password" type="password" autoComplete="current-password" />
          </Field>
          <Field label="Type DELETE to confirm" htmlFor="confirmText" error={state.fieldErrors?.confirmText}>
            <Input id="confirmText" name="confirmText" autoComplete="off" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton variant="danger" pendingText="Deleting…">
              Delete permanently
            </SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
