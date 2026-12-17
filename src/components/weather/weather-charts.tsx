"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const AXIS = { fontSize: 11, fill: "#8b97ab" };
export type ChartHour = { label: string; wind: number | null; gust: number | null; precip: number | null };

function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number | null; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-strong bg-elevated px-3 py-2 text-[12px] shadow-pop">
      <p className="text-muted">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="mt-0.5 flex items-center gap-2 tabular-nums text-ink">
          <span className="inline-block h-0.5 w-3 rounded" style={{ background: p.color }} aria-hidden />
          {p.name}: {p.value ?? "–"}
        </p>
      ))}
    </div>
  );
}

export function WindChart({ data, windLimit, gustLimit, level }: { data: ChartHour[]; windLimit: number | null; gustLimit: number | null; level: number }) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded bg-[#3d7cff]" aria-hidden /> Wind at {level} m (km/h)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 rounded bg-[#2dd4ee]" aria-hidden /> Gusts (km/h)
        </span>
        {(windLimit != null || gustLimit != null) && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 border-t border-dashed border-caution" aria-hidden /> Your aircraft&apos;s limits
          </span>
        )}
      </div>
      <div className="h-52" role="img" aria-label="Hourly wind and gust forecast. The hourly table below lists every value.">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="rgb(148 163 184 / 0.08)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} interval="preserveStartEnd" minTickGap={18} />
            <YAxis tickLine={false} axisLine={false} tick={AXIS} width={40} allowDecimals={false} />
            <Tooltip cursor={{ stroke: "rgb(148 163 184 / 0.3)" }} content={(p) => <Tip active={p.active} label={p.label as string} payload={p.payload as never} />} />
            {windLimit != null && <ReferenceLine y={windLimit} stroke="#fbbf24" strokeDasharray="4 4" ifOverflow="extendDomain" label={{ value: `Wind limit ${windLimit}`, fill: "#fbbf24", fontSize: 10, position: "insideTopLeft" }} />}
            {gustLimit != null && gustLimit !== windLimit && <ReferenceLine y={gustLimit} stroke="#fbbf24" strokeDasharray="2 4" ifOverflow="extendDomain" label={{ value: `Gust limit ${gustLimit}`, fill: "#fbbf24", fontSize: 10, position: "insideTopRight" }} />}
            <Line name="Wind" type="monotone" dataKey="wind" stroke="#3d7cff" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
            <Line name="Gusts" type="monotone" dataKey="gust" stroke="#2dd4ee" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function PrecipChart({ data }: { data: ChartHour[] }) {
  return (
    <div>
      <p className="mb-2 text-[12px] text-muted">Chance of precipitation (%)</p>
      <div className="h-32" role="img" aria-label="Hourly chance of precipitation. The hourly table below lists every value.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} stroke="rgb(148 163 184 / 0.08)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} interval="preserveStartEnd" minTickGap={18} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={AXIS} width={40} />
            <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.03)" }} content={(p) => <Tip active={p.active} label={p.label as string} payload={p.payload as never} />} />
            <Bar name="Precipitation chance %" dataKey="precip" fill="#3d7cff" radius={[3, 3, 0, 0]} maxBarSize={16} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
