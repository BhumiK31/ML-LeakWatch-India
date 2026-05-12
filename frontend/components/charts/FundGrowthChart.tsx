"use client";

import * as React from "react";
import type { TimeseriesPoint } from "@/lib/api-types";
import { formatFundsLakh } from "@/lib/utils";

function bandColor(band: string | null | undefined): string {
  switch (band) {
    case "Critical": return "var(--rk-crit)";
    case "High":     return "var(--rk-high)";
    case "Moderate": return "var(--rk-mod)";
    case "Low":      return "var(--rk-low)";
    default:         return "var(--ink-3)";
  }
}

export function FundGrowthChart({ points }: { points: TimeseriesPoint[] }) {
  const data = points
    .filter((p) => p.funds !== null && p.funds !== undefined)
    .map((p, i, arr) => {
      const prev = i > 0 ? arr[i - 1].funds ?? 0 : null;
      const curr = p.funds ?? 0;
      const yoy = prev && prev > 0 ? ((curr - prev) / prev) * 100 : null;
      return {
        year: p.year,
        funds: curr,
        band: p.band,
        risk: p.risk_score,
        yoy,
      };
    });

  if (!data.length) {
    return <div className="lw-caption">No fund history available.</div>;
  }

  const max = Math.max(...data.map((d) => d.funds));
  const totalGrowth =
    data.length > 1 && data[0].funds > 0
      ? ((data[data.length - 1].funds - data[0].funds) / data[0].funds) * 100
      : null;

  return (
    <div>
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
          alignItems: "end",
          gap: 14,
          height: 240,
          padding: "8px 0 0",
          borderBottom: "1px solid var(--ink)",
        }}
      >
        {data.map((d) => {
          const h = Math.max(6, (d.funds / max) * 220);
          const color = bandColor(d.band);
          return (
            <div
              key={d.year}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                height: "100%",
                justifyContent: "flex-end",
                position: "relative",
              }}
              title={`${d.year}: ${formatFundsLakh(d.funds)}${
                d.yoy !== null ? ` · ${d.yoy > 0 ? "+" : ""}${d.yoy.toFixed(0)}% YoY` : ""
              }${d.risk !== null && d.risk !== undefined ? ` · risk ${d.risk.toFixed(0)}` : ""}`}
            >
              {d.yoy !== null && (
                <div
                  className="lw-mono lw-tnum"
                  style={{
                    fontSize: 10,
                    textAlign: "center",
                    color: d.yoy > 50 ? "var(--rk-crit)" : d.yoy > 0 ? "var(--ink-2)" : "var(--rk-low)",
                    marginBottom: 4,
                  }}
                >
                  {d.yoy > 0 ? "+" : ""}
                  {d.yoy.toFixed(0)}%
                </div>
              )}
              <div
                style={{
                  height: h,
                  background: d.band ? color : "var(--ink-3)",
                  borderTop: "1px solid var(--ink)",
                  transition: "height 240ms ease",
                  position: "relative",
                }}
              >
                {d.risk !== null && d.risk !== undefined && (
                  <div
                    aria-hidden
                    style={{
                      position: "absolute",
                      top: -1,
                      left: 0,
                      right: 0,
                      height: 4,
                      background: color,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
          gap: 14,
          marginTop: 8,
        }}
      >
        {data.map((d) => (
          <div
            key={d.year}
            style={{ textAlign: "center" }}
          >
            <div
              className="lw-mono lw-tnum"
              style={{ fontSize: 11, color: "var(--ink-3)" }}
            >
              {d.year}
            </div>
            <div
              className="lw-mono lw-tnum"
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                marginTop: 2,
              }}
            >
              {d.funds >= 100 ? `${(d.funds / 100).toFixed(1)}Cr` : `${d.funds.toFixed(0)}L`}
            </div>
          </div>
        ))}
      </div>

      {totalGrowth !== null && (
        <div
          className="flex items-baseline justify-between flex-wrap"
          style={{ marginTop: 20, gap: 14 }}
        >
          <div>
            <div className="lw-cap" style={{ marginBottom: 4 }}>Cumulative growth</div>
            <div
              className="lw-serif-b lw-tnum"
              style={{
                fontSize: 32,
                lineHeight: 1,
                color: totalGrowth > 200 ? "var(--rk-crit)" : totalGrowth > 50 ? "var(--rk-high)" : "var(--ink)",
              }}
            >
              {totalGrowth > 0 ? "+" : ""}
              {totalGrowth.toFixed(0)}%
            </div>
          </div>
          <div className="lw-caption" style={{ maxWidth: 360, textAlign: "right" }}>
            from {data[0].year} ({formatFundsLakh(data[0].funds)}) to {data[data.length - 1].year}{" "}
            ({formatFundsLakh(data[data.length - 1].funds)})
          </div>
        </div>
      )}
    </div>
  );
}
