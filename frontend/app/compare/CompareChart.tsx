"use client";

import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TimeseriesPoint } from "@/lib/api-types";

export type Side = {
  district_id: number;
  district: string;
  state: string;
  points: TimeseriesPoint[];
};

type Metric = "funds" | "perHousehold" | "risk";

const COLOR_A = "#0ea5e9"; // blue
const COLOR_B = "#ea580c"; // orange — matches --rk-high

type Row = {
  year: number;
  a: number | null;
  b: number | null;
};

function build(left: Side, right: Side, metric: Metric): Row[] {
  const years = Array.from(
    new Set([...left.points.map((p) => p.year), ...right.points.map((p) => p.year)])
  ).sort((x, y) => x - y);

  const pick = (side: Side, year: number): number | null => {
    const p = side.points.find((q) => q.year === year);
    if (!p) return null;
    if (metric === "funds") return p.funds ?? null;
    if (metric === "risk") return p.risk_score ?? null;
    // perHousehold — rupees per household (lakh-funds × 1e5 / hh)
    if (p.funds && p.households_worked && p.households_worked > 0) {
      return (p.funds * 1e5) / p.households_worked;
    }
    return null;
  };

  return years.map((y) => ({ year: y, a: pick(left, y), b: pick(right, y) }));
}

function fmt(metric: Metric, n: number): string {
  if (metric === "funds") {
    if (n >= 100) return `₹${(n / 100).toFixed(2)} Cr`;
    return `₹${n.toFixed(1)} L`;
  }
  if (metric === "risk") {
    return `${n.toFixed(0)} / 100`;
  }
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
}

function axisFmt(metric: Metric, n: number): string {
  if (metric === "funds") {
    if (n >= 100) return `${(n / 100).toFixed(0)}Cr`;
    return `${n.toFixed(0)}L`;
  }
  if (metric === "risk") return `${n}`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`;
  return `${n}`;
}

export function CompareChart({ left, right }: { left: Side; right: Side }) {
  const [metric, setMetric] = React.useState<Metric>("funds");
  const rows = React.useMemo(() => build(left, right, metric), [left, right, metric]);

  const yDomain: [number | "auto", number | "auto"] =
    metric === "risk" ? [0, 100] : ["auto", "auto"];

  const tabs: { id: Metric; label: string; sub: string }[] = [
    { id: "funds", label: "Funds", sub: "annual allocation" },
    { id: "perHousehold", label: "Per-household", sub: "efficiency lens" },
    { id: "risk", label: "Risk score", sub: "0–100, by year" },
  ];

  const empty = rows.every((r) => r.a === null && r.b === null);

  return (
    <div>
      <div
        className="flex flex-wrap items-end justify-between"
        style={{ gap: 16, marginBottom: 18 }}
      >
        <div>
          <div className="lw-cap">View</div>
          <div
            role="tablist"
            className="flex"
            style={{
              marginTop: 6,
              border: "1px solid var(--hair-2)",
              borderRadius: 4,
              overflow: "hidden",
              background: "var(--paper)",
            }}
          >
            {tabs.map((t) => {
              const active = metric === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMetric(t.id)}
                  className="lw-mono"
                  style={{
                    border: 0,
                    borderRight: "1px solid var(--hair-2)",
                    background: active ? "var(--ink)" : "transparent",
                    color: active ? "var(--paper)" : "var(--ink-2)",
                    padding: "8px 16px",
                    fontSize: 11,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    cursor: "pointer",
                    transition: "all 120ms ease",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center" style={{ gap: 18, fontSize: 12 }}>
          <LegendSwatch color={COLOR_A} label={left.district} />
          <LegendSwatch color={COLOR_B} label={right.district} />
        </div>
      </div>

      <div
        style={{
          border: "1px solid var(--hair)",
          padding: 20,
          background: "var(--surface)",
          minHeight: 320,
        }}
      >
        {empty ? (
          <div
            className="lw-caption flex items-center justify-center"
            style={{ height: 280 }}
          >
            No data for this metric.
          </div>
        ) : (
          <div style={{ height: 320 }}>
            <ResponsiveContainer>
              <LineChart data={rows} margin={{ top: 12, right: 20, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--hair)" />
                <XAxis
                  dataKey="year"
                  stroke="var(--ink-3)"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="var(--ink-3)"
                  fontSize={11}
                  tickLine={false}
                  domain={yDomain}
                  tickFormatter={(v) => axisFmt(metric, Number(v))}
                />
                {metric === "risk" && (
                  <>
                    <ReferenceLine y={30} stroke="var(--rk-low)" strokeDasharray="3 3" />
                    <ReferenceLine y={60} stroke="var(--rk-mod)" strokeDasharray="3 3" />
                    <ReferenceLine y={80} stroke="var(--rk-high)" strokeDasharray="3 3" />
                  </>
                )}
                <Tooltip
                  cursor={{ stroke: "var(--ink-3)", strokeDasharray: "3 3" }}
                  contentStyle={{
                    background: "var(--paper)",
                    border: "1px solid var(--hair-2)",
                    borderRadius: 4,
                    fontSize: 12,
                    fontFamily: "var(--font-geist-mono)",
                  }}
                  formatter={(value: unknown, name) => {
                    const num = typeof value === "number" ? value : Number(value);
                    if (!isFinite(num)) return ["—", name];
                    return [fmt(metric, num), name];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="a"
                  name={left.district}
                  stroke={COLOR_A}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: COLOR_A }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="b"
                  name={right.district}
                  stroke={COLOR_B}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: COLOR_B }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="lw-caption" style={{ marginTop: 12, lineHeight: 1.5 }}>
        {metric === "funds" &&
          "Annual funds released for the scheme, year over year. Watch for sustained gaps and sudden inflection points."}
        {metric === "perHousehold" &&
          "Funds divided by households worked. A rising line when households stay flat is a classic leak signature."}
        {metric === "risk" &&
          "Model-assigned anomaly score. Dashed lines mark band thresholds at 30, 60, 80."}
      </div>
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span
      className="inline-flex items-center"
      style={{ gap: 8, color: "var(--ink-2)" }}
    >
      <span
        aria-hidden
        style={{
          width: 18,
          height: 3,
          background: color,
          borderRadius: 2,
        }}
      />
      <span className="lw-mono" style={{ fontSize: 11, letterSpacing: "0.02em" }}>
        {label.toUpperCase()}
      </span>
    </span>
  );
}
