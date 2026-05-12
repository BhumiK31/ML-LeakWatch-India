"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DriftReport, ScoreRow } from "@/lib/api-types";

// Power BI default theme colors (Microsoft).
const PBI = {
  blue: "#118DFF",
  navy: "#12239E",
  orange: "#E66C37",
  purple: "#6B007B",
  pink: "#E044A7",
  blueViolet: "#744EC2",
  gold: "#D9B300",
  red: "#D64550",
  teal: "#197278",
  green: "#1AAB40",
  bandCritical: "#D64550",
  bandHigh: "#E66C37",
  bandModerate: "#D9B300",
  bandLow: "#1AAB40",
};

const BAND_COLOR: Record<string, string> = {
  Critical: PBI.bandCritical,
  High: PBI.bandHigh,
  Moderate: PBI.bandModerate,
  Low: PBI.bandLow,
};

const AXIS_STYLE = { fontSize: 10, fill: "#605E5C" } as const;
const GRID_STROKE = "rgba(96, 94, 92, 0.14)";

const TOOLTIP_STYLE = {
  backgroundColor: "#ffffff",
  border: "1px solid #E1DFDD",
  borderRadius: 2,
  color: "#252423",
  fontSize: 11,
  padding: "6px 10px",
  boxShadow: "0 1.2px 3.6px rgba(0,0,0,0.11), 0 6.4px 14.4px rgba(0,0,0,0.13)",
};

const CURSOR_FILL = { fill: "rgba(17, 141, 255, 0.06)" };

/* -------- Tiny inline sparkline used inside KPI tiles -------- */

export function Sparkline({
  values,
  color = PBI.blue,
  width = 76,
  height = 22,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pad = 2;
  const w = width;
  const h = height - pad * 2;
  const stepX = values.length > 1 ? w / (values.length - 1) : 0;
  const points = values.map((v, i) => ({
    x: i * stepX,
    y: pad + (h - ((v - min) / range) * h),
  }));
  const last = points[points.length - 1];
  const areaPath =
    `M 0 ${height} ` +
    points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
    ` L ${w} ${height} Z`;
  const linePath =
    `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} ` +
    points.slice(1).map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const id = `spark-${color.replace("#", "")}-${values.length}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.32} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d={areaPath}
        fill={`url(#${id})`}
        style={{ animation: "lw-pbi-fade-in-up 700ms ease-out both", animationDelay: "120ms" }}
      />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: 220,
          animation: "lw-pbi-spark-draw 900ms ease-out both",
        }}
      />
      <circle
        cx={last.x}
        cy={last.y}
        r={1.8}
        fill={color}
        style={{ animation: "lw-pbi-pulse-soft 2.4s ease-in-out infinite" }}
      />
    </svg>
  );
}

/* ------------------------------ Visuals ------------------------------ */

export function RiskDistributionColumn({ scores }: { scores: ScoreRow[] }) {
  const buckets = React.useMemo(() => {
    const bins = Array.from({ length: 10 }, (_, i) => ({
      bucket: `${i * 10}-${i * 10 + 9}`,
      lo: i * 10,
      count: 0,
    }));
    for (const s of scores) {
      const idx = Math.min(9, Math.floor(s.risk_score / 10));
      bins[idx].count += 1;
    }
    return bins;
  }, [scores]);

  const [hovered, setHovered] = React.useState<number | null>(null);

  return (
    <div className="h-full w-full min-h-0">
      <ResponsiveContainer>
        <BarChart
          data={buckets}
          margin={{ top: 14, right: 12, left: -10, bottom: 0 }}
          onMouseLeave={() => setHovered(null)}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="bucket" tick={AXIS_STYLE} axisLine={{ stroke: GRID_STROKE }} tickLine={false} />
          <YAxis tick={AXIS_STYLE} axisLine={{ stroke: GRID_STROKE }} tickLine={false} width={28} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={CURSOR_FILL} formatter={(v) => [`${v} districts`, "Count"]} />
          <Bar
            dataKey="count"
            radius={[2, 2, 0, 0]}
            animationDuration={750}
            animationEasing="ease-out"
            onMouseEnter={(_, i) => setHovered(i)}
          >
            {buckets.map((b, i) => {
              const band =
                b.lo >= 81 ? PBI.bandCritical : b.lo >= 61 ? PBI.bandHigh : b.lo >= 31 ? PBI.bandModerate : PBI.bandLow;
              const dimmed = hovered !== null && hovered !== i;
              return (
                <Cell
                  key={i}
                  fill={band}
                  fillOpacity={dimmed ? 0.35 : 1}
                  style={{ transition: "fill-opacity 180ms ease-out" }}
                />
              );
            })}
            <LabelList
              dataKey="count"
              position="top"
              style={{ fontSize: 9, fill: "#605E5C" }}
              formatter={(v: unknown) => (typeof v === "number" && v > 0 ? v : "")}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RiskBandDonut({ scores }: { scores: ScoreRow[] }) {
  const data = React.useMemo(() => {
    const counts: Record<string, number> = { Critical: 0, High: 0, Moderate: 0, Low: 0 };
    for (const s of scores) counts[s.band] = (counts[s.band] ?? 0) + 1;
    return ["Low", "Moderate", "High", "Critical"]
      .map((name) => ({ name, value: counts[name] ?? 0, color: BAND_COLOR[name] }))
      .filter((d) => d.value > 0);
  }, [scores]);

  const total = scores.length;
  const [activeIdx, setActiveIdx] = React.useState<number | null>(null);
  const active = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="relative h-full w-full min-h-0">
      <ResponsiveContainer>
        <PieChart onMouseLeave={() => setActiveIdx(null)}>
          <Pie
            data={data}
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={1}
            dataKey="value"
            stroke="#ffffff"
            strokeWidth={2}
            isAnimationActive
            animationDuration={800}
            animationEasing="ease-out"
            onMouseEnter={(_, i) => setActiveIdx(i)}
          >
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.color}
                fillOpacity={activeIdx === null || activeIdx === i ? 1 : 0.35}
                style={{
                  transition: "fill-opacity 220ms ease-out, transform 220ms ease-out",
                  transformOrigin: "center",
                  transform: activeIdx === i ? "scale(1.025)" : "scale(1)",
                }}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(v, name) => {
              const n = typeof v === "number" ? v : Number(v) || 0;
              return [`${n} (${total ? ((n / total) * 100).toFixed(0) : 0}%)`, name];
            }}
          />
          <Legend
            verticalAlign="bottom"
            iconType="square"
            iconSize={8}
            wrapperStyle={{ fontSize: 10, paddingTop: 2, color: "#605E5C" }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6 leading-tight">
        <div
          key={active?.name ?? "all"}
          className="text-[22px] font-semibold tabular-nums text-[#252423] dark:text-[#F3F2F1]"
          style={{
            color: active?.color,
            animation: "lw-pbi-fade-in-up 220ms ease-out both",
          }}
        >
          {(active?.value ?? total).toLocaleString("en-IN")}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-[#605E5C] dark:text-[#A19F9D]">
          {active ? active.name.toLowerCase() : "districts"}
        </div>
      </div>
    </div>
  );
}

export function StateRiskBarChart({ scores }: { scores: ScoreRow[] }) {
  const data = React.useMemo(() => {
    const byState = new Map<string, { state: string; critical: number; high: number }>();
    for (const s of scores) {
      const row = byState.get(s.state) ?? { state: s.state, critical: 0, high: 0 };
      if (s.band === "Critical") row.critical += 1;
      else if (s.band === "High") row.high += 1;
      byState.set(s.state, row);
    }
    return [...byState.values()]
      .map((r) => ({ ...r, flagged: r.critical + r.high }))
      .filter((r) => r.flagged > 0)
      .sort((a, b) => b.flagged - a.flagged)
      .slice(0, 10)
      .map((r) => ({
        ...r,
        state: r.state.replace(/ AND /g, " & "),
        stateShort: shortenState(r.state),
      }));
  }, [scores]);

  return (
    <div className="h-full w-full min-h-0">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis type="number" tick={AXIS_STYLE} axisLine={{ stroke: GRID_STROKE }} tickLine={false} />
          <YAxis
            dataKey="stateShort"
            type="category"
            width={84}
            tick={AXIS_STYLE}
            axisLine={{ stroke: GRID_STROKE }}
            tickLine={false}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={CURSOR_FILL}
            labelFormatter={(label, payload) =>
              (payload?.[0]?.payload as { state?: string })?.state ?? label
            }
          />
          <Legend wrapperStyle={{ fontSize: 10, color: "#605E5C" }} iconType="square" iconSize={8} />
          <Bar
            dataKey="critical"
            stackId="a"
            name="Critical"
            fill={PBI.bandCritical}
            animationDuration={750}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="high"
            stackId="a"
            name="High"
            fill={PBI.bandHigh}
            radius={[0, 2, 2, 0]}
            animationDuration={750}
            animationEasing="ease-out"
            animationBegin={120}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StateAverageRiskChart({ scores }: { scores: ScoreRow[] }) {
  const data = React.useMemo(() => {
    const byState = new Map<string, { state: string; total: number; count: number }>();
    for (const s of scores) {
      const row = byState.get(s.state) ?? { state: s.state, total: 0, count: 0 };
      row.total += s.risk_score;
      row.count += 1;
      byState.set(s.state, row);
    }
    return [...byState.values()]
      .map((r) => ({
        state: r.state,
        stateShort: shortenState(r.state),
        avg: Number((r.total / Math.max(r.count, 1)).toFixed(1)),
        count: r.count,
      }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 10);
  }, [scores]);

  return (
    <div className="h-full w-full min-h-0">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis
            type="number"
            tick={AXIS_STYLE}
            axisLine={{ stroke: GRID_STROKE }}
            tickLine={false}
            domain={[0, 100]}
          />
          <YAxis
            dataKey="stateShort"
            type="category"
            width={84}
            tick={AXIS_STYLE}
            axisLine={{ stroke: GRID_STROKE }}
            tickLine={false}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={CURSOR_FILL}
            labelFormatter={(_, payload) =>
              (payload?.[0]?.payload as { state?: string })?.state ?? ""
            }
            formatter={(v, _name, item) => {
              const count = (item as { payload?: { count: number } }).payload?.count ?? 0;
              return [`${v} avg · ${count} districts`, "Risk"];
            }}
          />
          <Bar
            dataKey="avg"
            name="Avg risk"
            radius={[0, 2, 2, 0]}
            animationDuration={750}
            animationEasing="ease-out"
          >
            {data.map((d, i) => {
              const c =
                d.avg >= 81
                  ? PBI.bandCritical
                  : d.avg >= 61
                    ? PBI.bandHigh
                    : d.avg >= 31
                      ? PBI.bandModerate
                      : PBI.bandLow;
              return (
                <Cell
                  key={i}
                  fill={c}
                  style={{ transition: "fill-opacity 180ms ease-out" }}
                />
              );
            })}
            <LabelList
              dataKey="avg"
              position="right"
              style={{ fontSize: 9, fill: "#252423" }}
              formatter={(v: unknown) => (typeof v === "number" ? v.toFixed(0) : "")}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DriftBarChart({ drift }: { drift: DriftReport | null }) {
  const data = React.useMemo(() => {
    if (!drift) return [];
    return Object.entries(drift.kl_per_feature)
      .map(([feature, kl]) => ({
        feature: feature.replace(/_/g, " "),
        kl: Number(kl.toFixed(5)),
        breach: drift.breaches.includes(feature),
      }))
      .sort((a, b) => b.kl - a.kl)
      .slice(0, 8);
  }, [drift]);

  if (!data.length) {
    return (
      <div className="flex h-full w-full min-h-0 items-center justify-center text-[11px] text-[#605E5C]">
        Drift baseline unavailable.
      </div>
    );
  }

  return (
    <div className="h-full w-full min-h-0">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis type="number" tick={AXIS_STYLE} axisLine={{ stroke: GRID_STROKE }} tickLine={false} />
          <YAxis
            dataKey="feature"
            type="category"
            width={96}
            tick={AXIS_STYLE}
            axisLine={{ stroke: GRID_STROKE }}
            tickLine={false}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={CURSOR_FILL} formatter={(v) => [v, "KL"]} />
          <Bar
            dataKey="kl"
            name="KL divergence"
            radius={[0, 2, 2, 0]}
            animationDuration={750}
            animationEasing="ease-out"
          >
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.breach ? PBI.bandCritical : PBI.blue}
                style={{ transition: "fill-opacity 180ms ease-out" }}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.min(100, (value / max) * 100);
  const color =
    value >= 81 ? PBI.bandCritical : value >= 61 ? PBI.bandHigh : value >= 31 ? PBI.bandModerate : PBI.bandLow;
  return (
    <div className="group/bar relative h-1.5 w-full overflow-hidden rounded-sm bg-[#F3F2F1] dark:bg-[#2B2B2B]">
      <div
        className="absolute inset-y-0 left-0 rounded-sm"
        style={{
          width: `${pct}%`,
          background: color,
          animation: "lw-pbi-bar-grow 700ms cubic-bezier(0.16,1,0.3,1) both",
          transition: "filter 180ms ease-out",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-sm opacity-0 transition-opacity duration-200 group-hover/bar:opacity-60"
        style={{
          width: `${pct}%`,
          background: `linear-gradient(90deg, transparent 0%, ${color}88 50%, transparent 100%)`,
        }}
      />
    </div>
  );
}

/* ------------------------------ Utilities ------------------------------ */

const STATE_SHORTNAMES: Record<string, string> = {
  "ANDHRA PRADESH": "Andhra Pradesh",
  "ARUNACHAL PRADESH": "Arunachal Pr.",
  "HIMACHAL PRADESH": "Himachal Pr.",
  "MADHYA PRADESH": "Madhya Pr.",
  "UTTAR PRADESH": "Uttar Pradesh",
  "JAMMU AND KASHMIR": "J & K",
  "WEST BENGAL": "West Bengal",
  "TAMIL NADU": "Tamil Nadu",
  "MAHARASHTRA": "Maharashtra",
  "KARNATAKA": "Karnataka",
  "TELANGANA": "Telangana",
  "RAJASTHAN": "Rajasthan",
  "CHHATTISGARH": "Chhattisgarh",
  "UTTARAKHAND": "Uttarakhand",
};

function shortenState(name: string): string {
  const upper = name.toUpperCase();
  if (STATE_SHORTNAMES[upper]) return STATE_SHORTNAMES[upper];
  return name.length > 14 ? `${name.slice(0, 13)}…` : name;
}
