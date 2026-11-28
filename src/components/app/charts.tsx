"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type { TrendPoint } from "@/components/app/format";
import type { TrendPoint } from "@/components/app/format";
export type CategoryPoint = { label: string; count: number; color?: string };

/* Closed palette: #52a8ff active, #62c073 success, #999999 muted. */
const ACTIVE = "#52a8ff";
const SUCCESS = "#62c073";
const MUTED = "#999999";

const chartPalette = [ACTIVE, SUCCESS, MUTED];

const axisTick = {
  fill: MUTED,
  fontSize: 11,
  fontFamily: '"Geist Mono", monospace',
};
const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--line-strong)",
  borderRadius: 0,
  fontSize: 12,
  fontFamily: '"Geist Mono", monospace',
  color: "var(--ink)",
  boxShadow: "0 16px 48px rgba(0, 0, 0, 0.8)",
};

function EmptyChart({ label }: { label: string }) {
  return (
    <p className="py-16 text-center font-mono text-[12px] uppercase tracking-[0.08em] text-muted">{label}</p>
  );
}

export function TrendAreaChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) {
    return <EmptyChart label="No activity in this period" />;
  }
  return (
    <div role="img" className="h-60 w-full" aria-label="Reports over the last thirty days">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="pgReportsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACTIVE} stopOpacity={0.28} />
              <stop offset="100%" stopColor={ACTIVE} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11, fontFamily: '"Geist Mono", monospace', color: MUTED }} />
          <Area
            type="monotone"
            dataKey="reports"
            name="Reports"
            stroke={ACTIVE}
            strokeWidth={2}
            fill="url(#pgReportsFill)"
          />
          <Area
            type="monotone"
            dataKey="concealed"
            name="Concealed"
            stroke={SUCCESS}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) {
    return <EmptyChart label="No data to chart yet" />;
  }
  return (
    <div role="img" className="h-60 w-full" aria-label="Category distribution">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--surface-sunken)" }} />
          <Bar dataKey="count" name="Reports" radius={0} maxBarSize={48}>
            {data.map((entry, index) => (
              <Cell key={`${entry.label}-${index}`} fill={entry.color ?? chartPalette[index % chartPalette.length] ?? ACTIVE} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDonutChart({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) {
    return <EmptyChart label="No data to chart yet" />;
  }
  return (
    <div role="img" className="flex h-60 w-full items-center" aria-label="Category breakdown">
      <ResponsiveContainer width="55%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={76}
            paddingAngle={2}
            stroke="var(--surface)"
            strokeWidth={2}
          >
            {data.map((entry, index) => (
              <Cell key={`${entry.label}-${index}`} fill={entry.color ?? chartPalette[index % chartPalette.length] ?? ACTIVE} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="w-45 shrink-0 space-y-2 font-mono text-[12px]">
        {data.map((entry, index) => (
          <li key={`${entry.label}-legend`} className="flex items-center gap-2 text-muted">
            <span
              className="size-1.5 shrink-0"
              style={{ background: entry.color ?? chartPalette[index % chartPalette.length] ?? ACTIVE }}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{entry.label}</span>
            <span className="data-strong">{entry.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
