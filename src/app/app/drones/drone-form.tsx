"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ImagePlus } from "lucide-react";
import { saveDrone } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import { CLASS_MARKS, idRequirements, type DroneSpecs } from "@/lib/drone-specs";
import type { Drone } from "@/lib/supabase/types";
import type { FormState } from "@/lib/validation/auth";

function str(v: unknown) {
  return v === null || v === undefined ? "" : String(v);
}

export function DroneForm({ drone, specs, imageUrl, disabled }: { drone?: Drone; specs?: DroneSpecs; imageUrl?: string | null; disabled?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(saveDrone, {});
  const v = (k: string, fallback: unknown) => (state.values && k in state.values ? state.values[k] : str(fallback));
  const e = (k: string) => state.fieldErrors?.[k];
  const [mass, setMass] = useState(v("takeoff_mass_g", drone?.takeoff_mass_g));
  const [camera, setCamera] = useState(drone ? drone.has_camera : true);
  const [preview, setPreview] = useState<string | null>(imageUrl ?? null);
  const ids = idRequirements(mass ? Number(mass) : null, camera);
  const m = specs?.manufacturer ?? {};
  const l = specs?.limits ?? {};

  return (
    <form action={action} noValidate>
      {drone && <input type="hidden" name="id" value={drone.id} />}
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}

      <FormSection title="Aircraft" description="How you identify this drone.">
        <Field label="Manufacturer" htmlFor="manufacturer" error={e("manufacturer")}>
          <Input id="manufacturer" name="manufacturer" defaultValue={v("manufacturer", drone?.manufacturer)} disabled={disabled} required />
        </Field>
        <Field label="Model" htmlFor="model" error={e("model")}>
          <Input id="model" name="model" defaultValue={v("model", drone?.model)} disabled={disabled} required />
        </Field>
        <Field label="Nickname" htmlFor="nickname" hint="Optional. Shown instead of the model name." error={e("nickname")}>
          <Input id="nickname" name="nickname" defaultValue={v("nickname", drone?.nickname)} disabled={disabled} />
        </Field>
        <Field label="Serial number" htmlFor="serial_number" error={e("serial_number")}>
          <Input id="serial_number" name="serial_number" defaultValue={v("serial_number", drone?.serial_number)} disabled={disabled} autoComplete="off" />
        </Field>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-[13px] font-medium text-ink-2">Photo</span>
          <label className="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-line-strong bg-surface-2/50 p-3 transition-colors hover:border-brand/50">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-3 text-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <ImagePlus className="size-5" />}
            </span>
            <span className="text-[13px] text-muted">
              <span className="font-medium text-ink-2">{preview ? "Replace photo" : "Upload a photo"}</span>
              <br />
              JPEG, PNG or WebP, up to 5 MB. Stored privately.
            </span>
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={disabled}
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) setPreview(URL.createObjectURL(f));
              }}
            />
          </label>
        </div>
      </FormSection>

      <FormSection title="Classification" description="Determines the ID requirements and Open Category rules that apply.">
        <Field label="Take-off mass (g)" htmlFor="takeoff_mass_g" hint="Including anything attached, such as a light or payload." error={e("takeoff_mass_g")}>
          <Input id="takeoff_mass_g" name="takeoff_mass_g" type="number" inputMode="numeric" min={1} value={mass} onChange={(ev) => setMass(ev.target.value)} disabled={disabled} />
        </Field>
        <Field label="Class mark" htmlFor="class_mark" error={e("class_mark")}>
          <NativeSelect key={v("class_mark", drone?.class_mark)} id="class_mark" name="class_mark" defaultValue={v("class_mark", drone?.class_mark)} disabled={disabled}>
            <option value="">Not set</option>
            {CLASS_MARKS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <label className="flex items-center gap-2.5 text-[13.5px] text-ink-2">
          <input type="checkbox" name="has_camera" checked={camera} onChange={(ev) => setCamera(ev.target.checked)} disabled={disabled} className="size-4 accent-[var(--color-brand)]" />
          Has a camera or sensor that can capture personal data
        </label>
        <Field label="Remote ID" htmlFor="remote_id">
          <NativeSelect id="remote_id" name="remote_id" defaultValue={drone?.remote_id == null ? "" : drone.remote_id ? "yes" : "no"} disabled={disabled}>
            <option value="">Not sure</option>
            <option value="yes">Broadcasts Remote ID</option>
            <option value="no">No Remote ID</option>
          </NativeSelect>
        </Field>
        {ids && (
          <div className="rounded-xl border border-line bg-surface-2/60 p-3.5 text-[13px] sm:col-span-2">
            <p className="font-medium text-ink">UK ID requirements for this aircraft</p>
            <p className="mt-1 text-muted">
              Flyer ID: <span className="text-ink-2">{ids.flyerId}</span> · Operator ID: <span className="text-ink-2">{ids.operatorId}</span>
            </p>
            <p className="mt-1 text-[12px] text-subtle">{ids.note ?? "Based on the CAA's published table. Indoor-only or fully enclosed flying is different. Always confirm with the CAA."}</p>
          </div>
        )}
        <Field label="Operator ID shown on the aircraft" htmlFor="operator_id_displayed" error={e("operator_id_displayed")}>
          <Input id="operator_id_displayed" name="operator_id_displayed" defaultValue={v("operator_id_displayed", drone?.operator_id_displayed)} disabled={disabled} autoComplete="off" />
        </Field>
      </FormSection>

      <FormSection title="Purchase and warranty">
        <Field label="Purchase date" htmlFor="purchase_date" error={e("purchase_date")}>
          <Input id="purchase_date" name="purchase_date" type="date" defaultValue={v("purchase_date", drone?.purchase_date)} disabled={disabled} />
        </Field>
        <Field label="Warranty expires" htmlFor="warranty_expires" error={e("warranty_expires")}>
          <Input id="warranty_expires" name="warranty_expires" type="date" defaultValue={v("warranty_expires", drone?.warranty_expires)} disabled={disabled} />
        </Field>
        <Field label="Warranty or care plan notes" htmlFor="warranty_notes" className="sm:col-span-2" error={e("warranty_notes")}>
          <Textarea id="warranty_notes" name="warranty_notes" rows={2} defaultValue={v("warranty_notes", drone?.warranty_notes)} disabled={disabled} />
        </Field>
      </FormSection>

      <FormSection title="Manufacturer specifications" description="Copy these from the manufacturer's published spec sheet. We don't fill them in for you.">
        <Field label="Max wind resistance (km/h)" htmlFor="m_max_wind_kmh" error={e("m_max_wind_kmh")}>
          <Input id="m_max_wind_kmh" name="m_max_wind_kmh" type="number" step="0.1" defaultValue={v("m_max_wind_kmh", m.max_wind_kmh)} disabled={disabled} />
        </Field>
        <Field label="Max flight time (min)" htmlFor="m_max_flight_time_min" error={e("m_max_flight_time_min")}>
          <Input id="m_max_flight_time_min" name="m_max_flight_time_min" type="number" defaultValue={v("m_max_flight_time_min", m.max_flight_time_min)} disabled={disabled} />
        </Field>
        <Field label="Operating temp. min (°C)" htmlFor="m_min_temp_c" error={e("m_min_temp_c")}>
          <Input id="m_min_temp_c" name="m_min_temp_c" type="number" defaultValue={v("m_min_temp_c", m.min_temp_c)} disabled={disabled} />
        </Field>
        <Field label="Operating temp. max (°C)" htmlFor="m_max_temp_c" error={e("m_max_temp_c")}>
          <Input id="m_max_temp_c" name="m_max_temp_c" type="number" defaultValue={v("m_max_temp_c", m.max_temp_c)} disabled={disabled} />
        </Field>
        <Field label="Ingress protection (IP rating)" htmlFor="m_ip_rating" hint="Leave blank if none is published." error={e("m_ip_rating")}>
          <Input id="m_ip_rating" name="m_ip_rating" defaultValue={v("m_ip_rating", m.ip_rating)} disabled={disabled} placeholder="e.g. IP45" />
        </Field>
        <Field label="Source of these figures" htmlFor="specs_source" error={e("specs_source")}>
          <Input id="specs_source" name="specs_source" defaultValue={v("specs_source", drone?.specs_source)} disabled={disabled} placeholder="e.g. Manufacturer spec sheet, 2025" />
        </Field>
      </FormSection>

      <FormSection title="Your operating limits" description="Your own limits for this aircraft, used by the weather assessment. Pick values at or below the manufacturer's figures that suit your experience.">
        <Field label="Max sustained wind (km/h)" htmlFor="l_max_wind_kmh" error={e("l_max_wind_kmh")}>
          <Input id="l_max_wind_kmh" name="l_max_wind_kmh" type="number" step="0.1" defaultValue={v("l_max_wind_kmh", l.max_wind_kmh)} disabled={disabled} />
        </Field>
        <Field label="Max gusts (km/h)" htmlFor="l_max_gust_kmh" error={e("l_max_gust_kmh")}>
          <Input id="l_max_gust_kmh" name="l_max_gust_kmh" type="number" step="0.1" defaultValue={v("l_max_gust_kmh", l.max_gust_kmh)} disabled={disabled} />
        </Field>
        <Field label="Min temperature (°C)" htmlFor="l_min_temp_c" error={e("l_min_temp_c")}>
          <Input id="l_min_temp_c" name="l_min_temp_c" type="number" defaultValue={v("l_min_temp_c", l.min_temp_c)} disabled={disabled} />
        </Field>
        <Field label="Max chance of rain (%)" htmlFor="l_max_precip_prob" error={e("l_max_precip_prob")}>
          <Input id="l_max_precip_prob" name="l_max_precip_prob" type="number" min={0} max={100} defaultValue={v("l_max_precip_prob", l.max_precip_prob)} disabled={disabled} />
        </Field>
      </FormSection>

      <FormSection title="Notes">
        <Field label="Notes" htmlFor="notes" className="sm:col-span-2" error={e("notes")}>
          <Textarea id="notes" name="notes" rows={3} defaultValue={v("notes", drone?.notes)} disabled={disabled} />
        </Field>
      </FormSection>

      <div className="sticky bottom-0 -mx-5 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={drone ? `/app/drones/${drone.id}` : "/app/drones"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…" disabled={disabled}>
          {drone ? "Save changes" : "Add aircraft"}
        </SubmitButton>
      </div>
    </form>
  );
}
