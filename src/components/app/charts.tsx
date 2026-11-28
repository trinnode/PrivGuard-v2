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

const axisTick = { fill: "var(--ink-faint)", fontSize: 11 };
const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--ink)",
  boxShadow: "var(--shadow-md)",
};
const piePalette = [
  "var(--brand)",
  "var(--accent)",
  "var(--info)",
  "var(--warning)",
  "var(--danger)",
  "var(--muted)",
];

export function TrendAreaChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) {
    return <p className="py-16 text-center text-sm text-faint">No activity in this period.</p>;
  }
  return (
    <div role="img" className="h-60 w-full" aria-label="Reports over the last thirty days">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="pgReportsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11, color: "var(--ink-muted)" }} />
          <Area
            type="monotone"
            dataKey="reports"
            name="Reports"
            stroke="var(--brand)"
            strokeWidth={2}
            fill="url(#pgReportsFill)"
          />
          <Area
            type="monotone"
            dataKey="concealed"
            name="Concealed"
            stroke="var(--info)"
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
    return <p className="py-16 text-center text-sm text-faint">No data to chart yet.</p>;
  }
  return (
    <div role="img" className="h-60 w-full" aria-label="Category distribution">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--surface-sunken)" }} />
          <Bar dataKey="count" name="Reports" radius={[5, 5, 0, 0]} maxBarSize={48}>
            {data.map((entry, index) => (
              <Cell key={`${entry.label}-${index}`} fill={entry.color ?? piePalette[index % piePalette.length] ?? "var(--brand)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDonutChart({ data }: { data: CategoryPoint[] }) {
  if (data.length === 0) {
    return <p className="py-16 text-center text-sm text-faint">No data to chart yet.</p>;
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
              <Cell key={`${entry.label}-${index}`} fill={entry.color ?? piePalette[index % piePalette.length] ?? "var(--brand)"} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="w-45 shrink-0 space-y-2 text-xs">
        {data.map((entry, index) => (
          <li key={`${entry.label}-legend`} className="flex items-center gap-2 text-muted">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: entry.color ?? piePalette[index % piePalette.length] ?? "var(--brand)" }}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{entry.label}</span>
            <span className="numeric text-ink">{entry.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
