"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ShapFactor } from "@/lib/api-types";

export function ShapWaterfall({ factors }: { factors: ShapFactor[] }) {
  if (!factors.length) {
    return <div className="text-sm text-muted-foreground">No factor data available.</div>;
  }
  const data = factors.map((f) => ({
    name: f.feature,
    contribution: Number(f.contribution.toFixed(3)),
    value: f.value,
  }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <XAxis type="number" fontSize={11} stroke="currentColor" className="text-muted-foreground" />
          <YAxis dataKey="name" type="category" width={140} fontSize={11} stroke="currentColor" className="text-muted-foreground" />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--popover)",
              color: "var(--popover-foreground)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Bar dataKey="contribution" radius={[4, 4, 4, 4]}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.contribution >= 0 ? "#ef4444" : "#22c55e"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
