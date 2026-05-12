"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TimeseriesPoint } from "@/lib/api-types";
import { formatFundsLakh, formatNumber } from "@/lib/utils";

function formatFundsAxis(lakh: number): string {
  if (lakh >= 100) return `${(lakh / 100).toFixed(0)}Cr`;
  return `${lakh.toFixed(0)}L`;
}

function formatHouseholdsAxis(n: number): string {
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`;
  return `${n}`;
}

export function TimeSeriesChart({ points }: { points: TimeseriesPoint[] }) {
  if (!points.length) {
    return <div className="text-sm text-muted-foreground">No history available.</div>;
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="year" fontSize={12} stroke="currentColor" className="text-muted-foreground" />
          <YAxis
            yAxisId="left"
            fontSize={12}
            stroke="currentColor"
            className="text-muted-foreground"
            tickFormatter={(v) => formatFundsAxis(Number(v))}
          />
          <YAxis yAxisId="right" orientation="right" fontSize={12} domain={[0, 100]} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--popover)",
              color: "var(--popover-foreground)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value, name) => {
              const num = typeof value === "number" ? value : Number(value) || 0;
              if (name === "Funds") return [formatFundsLakh(num), name];
              if (name === "Households") return [formatNumber(num), name];
              if (name === "Risk score") return [`${num.toFixed(0)} / 100`, name];
              return [num, name];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="left" type="monotone" dataKey="funds" name="Funds" stroke="#0ea5e9" dot={false} strokeWidth={2} />
          <Line yAxisId="left" type="monotone" dataKey="households_worked" name="Households" stroke="#22c55e" dot={false} strokeWidth={2} />
          <Line yAxisId="right" type="monotone" dataKey="risk_score" name="Risk score" stroke="#ef4444" dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
