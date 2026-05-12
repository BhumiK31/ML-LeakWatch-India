"use client";

import type { TimeseriesPoint } from "@/lib/api-types";

function fmtINR(n: number): string {
  if (!isFinite(n) || n === 0) return "—";
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
}

export function PerHouseholdChart({ points }: { points: TimeseriesPoint[] }) {
  // funds is in LAKH (1L = ₹100,000) and households is raw count
  const data = points
    .filter((p) => p.funds && p.households_worked && p.households_worked > 0)
    .map((p) => ({
      year: p.year,
      perHh: ((p.funds ?? 0) * 100000) / (p.households_worked ?? 1),
      hh: p.households_worked ?? 0,
      funds: p.funds ?? 0,
    }));

  if (data.length < 2) {
    return <div className="lw-caption">Need at least two years of data to plot.</div>;
  }

  const max = Math.max(...data.map((d) => d.perHh));
  const min = Math.min(...data.map((d) => d.perHh));
  const range = Math.max(1, max - min);

  // Build SVG path
  const w = 100;
  const h = 60;
  const xStep = w / (data.length - 1);

  const points2 = data.map((d, i) => ({
    x: i * xStep,
    y: h - ((d.perHh - min) / range) * (h - 10) - 5,
    raw: d,
  }));

  const linePath = points2
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  const areaPath = `${linePath} L ${points2[points2.length - 1].x} ${h} L ${points2[0].x} ${h} Z`;

  const first = data[0];
  const last = data[data.length - 1];
  const delta = ((last.perHh - first.perHh) / Math.max(1, first.perHh)) * 100;

  return (
    <div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        width="100%"
        height={140}
        style={{ display: "block" }}
      >
        <defs>
          <linearGradient id="phh-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ink)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--ink)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#phh-grad)" />
        <path
          d={linePath}
          stroke="var(--ink)"
          strokeWidth="0.8"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        {points2.map((p, i) => (
          <g key={i}>
            <circle
              cx={p.x}
              cy={p.y}
              r="0.9"
              fill="var(--paper)"
              stroke="var(--ink)"
              strokeWidth="0.6"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>

      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
          gap: 6,
          marginTop: 4,
          fontSize: 10,
        }}
      >
        {data.map((d) => (
          <div key={d.year} className="lw-mono" style={{ textAlign: "center", color: "var(--ink-3)" }}>
            <div>{d.year}</div>
            <div className="lw-tnum" style={{ color: "var(--ink)", fontWeight: 600, marginTop: 2 }}>
              {fmtINR(d.perHh)}
            </div>
          </div>
        ))}
      </div>

      <div
        className="flex items-baseline justify-between"
        style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--hair)" }}
      >
        <div>
          <div className="lw-cap" style={{ marginBottom: 4 }}>Per-household</div>
          <div className="lw-serif-b lw-tnum" style={{ fontSize: 22, lineHeight: 1 }}>
            {fmtINR(last.perHh)}
          </div>
          <div className="lw-caption" style={{ marginTop: 4 }}>
            in {last.year}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="lw-cap" style={{ marginBottom: 4 }}>vs {first.year}</div>
          <div
            className="lw-mono lw-tnum"
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: delta > 50 ? "var(--rk-crit)" : delta > 0 ? "var(--ink)" : "var(--rk-low)",
            }}
          >
            {delta > 0 ? "+" : ""}
            {delta.toFixed(0)}%
          </div>
        </div>
      </div>
    </div>
  );
}
