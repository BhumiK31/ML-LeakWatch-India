"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TimeseriesPoint } from "@/lib/api-types";
import { formatFundsLakh } from "@/lib/utils";

const BAND_COLORS: Record<string, string> = {
  Severe: "#dc2626",
  High: "#f97316",
  Moderate: "#eab308",
  Low: "#22c55e",
};

function formatFundsAxis(lakh: number): string {
  if (lakh >= 100) return `${(lakh / 100).toFixed(0)}Cr`;
  return `${lakh.toFixed(0)}L`;
}

export function FundAllocationChart({ points }: { points: TimeseriesPoint[] }) {
  const data = points
    .filter((p) => p.funds !== null)
    .map((p) => ({
      year: p.year,
      funds: p.funds ?? 0,
      band: p.band ?? "Low",
      risk: p.risk_score ?? 0,
    }));

  if (!data.length) {
    return <div className="text-sm text-muted-foreground">No fund history available.</div>;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="year" fontSize={12} stroke="currentColor" className="text-muted-foreground" />
          <YAxis
            fontSize={12}
            stroke="currentColor"
            className="text-muted-foreground"
            tickFormatter={formatFundsAxis}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--popover)",
              color: "var(--popover-foreground)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value, _name, item) => {
              const p = (item as { payload?: { risk: number; band: string } }).payload;
              const num = typeof value === "number" ? value : Number(value) || 0;
              const risk = p?.risk ?? 0;
              const band = p?.band ?? "";
              return [
                `${formatFundsLakh(num)} · risk ${risk.toFixed(0)} (${band})`,
                "Fund allocation",
              ];
            }}
          />
          <Bar dataKey="funds" radius={[4, 4, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.year} fill={BAND_COLORS[d.band] ?? "#64748b"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
