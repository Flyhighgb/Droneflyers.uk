"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart } from "recharts";

const AXIS = { fontSize: 11, fill: "#8b97ab" };

function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-strong bg-elevated px-3 py-2 text-[12px] shadow-pop">
      <p className="text-muted">{label}</p>
      <p className="mt-0.5 font-medium tabular-nums text-ink">
        {payload[0].value} {unit}
      </p>
    </div>
  );
}

export function FlightsOverTimeChart({ data }: { data: { label: string; flights: number }[] }) {
  return (
    <div className="h-56" role="img" aria-label={`Flights per week over the last ${data.length} weeks`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="rgb(148 163 184 / 0.08)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} interval="preserveStartEnd" minTickGap={16} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS} width={40} />
          <Tooltip cursor={{ fill: "rgb(255 255 255 / 0.03)" }} content={(p) => <ChartTooltip {...(p as object)} label={p.label as string} payload={p.payload as never} unit="flights" />} />
          <Bar dataKey="flights" fill="#3d7cff" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HoursByMonthChart({ data }: { data: { label: string; hours: number }[] }) {
  return (
    <div className="h-56" role="img" aria-label="Flight hours by month">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="hours-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2dd4ee" stopOpacity={0.28} />
              <stop offset="1" stopColor="#2dd4ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgb(148 163 184 / 0.08)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} />
          <YAxis tickLine={false} axisLine={false} tick={AXIS} width={40} />
          <Tooltip cursor={{ stroke: "rgb(148 163 184 / 0.3)" }} content={(p) => <ChartTooltip {...(p as object)} label={p.label as string} payload={p.payload as never} unit="hours" />} />
          <Area type="monotone" dataKey="hours" stroke="#2dd4ee" strokeWidth={2} fill="url(#hours-fill)" dot={{ r: 3.5, fill: "#2dd4ee", stroke: "#0a101c", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
