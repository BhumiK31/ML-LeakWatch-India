import React from "react";
import type { ScoreOut } from "@/lib/api-types";
import { splitReason } from "@/lib/reason";

const FEATURE_LABELS: Record<string, string> = {
  fund_zscore: "Funds vs. national average (z-score)",
  district_fund_ratio: "District fund ratio (vs. yearly mean)",
  rolling_3yr_fund_std: "3-year fund volatility",
  yoy_change: "Year-over-year change",
  iforest_score: "Isolation Forest anomaly score",
  lof_score: "Local outlier factor",
  per_household_spend: "Per-household spend",
  fund_to_households_ratio: "Funds-to-households ratio",
  state_zscore: "State peer z-score",
  rainfall_adjusted: "Rainfall-adjusted demand",
  households_zscore: "Households served (z-score)",
};

const FEATURE_DESCRIPTIONS: Record<string, string> = {
  fund_zscore:
    "How far this district's total funds sit above the national mean, measured in standard deviations.",
  district_fund_ratio:
    "Ratio of the district's allocation versus its own yearly average. >1 means above-average year, <1 below.",
  rolling_3yr_fund_std:
    "Standard deviation of funds across the trailing three years — high values indicate erratic allocation.",
  yoy_change:
    "Percentage change in funds versus the prior year. Sudden jumps can signal leakage or political timing.",
  iforest_score:
    "Isolation Forest score (0–1) — higher means the district looks more anomalous to the ensemble.",
  lof_score:
    "Local Outlier Factor — measures how isolated this district is relative to its nearest neighbours.",
};

function humanFeature(key: string): string {
  if (FEATURE_LABELS[key]) return FEATURE_LABELS[key];
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function annotateSigma(text: string): React.ReactNode {
  const parts = text.split(/(σ)/g);
  if (parts.length === 1) return text;
  return parts.map((p, i) =>
    p === "σ" ? (
      <abbr
        key={i}
        title="sigma (σ) — standard deviation; a measure of how many 'typical-spread' units this district sits from the average. ±1σ ≈ ordinary, ±2σ ≈ uncommon, ±3σ ≈ rare."
        style={{
          textDecoration: "underline dotted var(--ink-3)",
          cursor: "help",
        }}
      >
        σ
      </abbr>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    ),
  );
}

function bandColor(band: string | null | undefined): string {
  switch (band) {
    case "Critical": return "var(--rk-crit)";
    case "High":     return "var(--rk-high)";
    case "Moderate": return "var(--rk-mod)";
    case "Low":      return "var(--rk-low)";
    default:         return "var(--ink)";
  }
}

export function FlagReasonCard({ score }: { score: ScoreOut | null }) {
  if (!score) {
    return (
      <div className="lw-card-flat" style={{ padding: 28 }}>
        <div className="lw-dateline" style={{ marginBottom: 14 }}>Flag reason</div>
        <div className="lw-caption" style={{ lineHeight: 1.6 }}>
          No score has been generated yet for this district.
        </div>
      </div>
    );
  }

  const bullets = score.reason ? splitReason(score.reason) : [];
  const color = bandColor(score.band);

  if (score.band === "Low" || (!score.reason && score.top_factors.length === 0)) {
    return (
      <blockquote
        className="lw-pq"
        style={{
          maxWidth: 720,
          borderLeftColor: color,
        }}
      >
        Operating within expected bands —{" "}
        <em>
          this district&apos;s spending, growth, and household coverage all align with
          peers.
        </em>{" "}
        No leakage signal triggered.
        <div className="lw-pq-author">
          — Flag reason ·{" "}
          <span className="lw-mono">{score.model_version}</span>
        </div>
      </blockquote>
    );
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <div
        className="lw-dateline"
        style={{ marginBottom: 14, color, letterSpacing: "0.08em" }}
      >
        Flag reason · {score.band}
      </div>
      {bullets.length ? (
        <ol
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gap: 14,
            borderLeft: `2px solid ${color}`,
            paddingLeft: 22,
          }}
        >
          {bullets.map((b, i) => (
            <li
              key={i}
              className="lw-serif"
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "clamp(18px, 1.7vw, 22px)",
                lineHeight: 1.42,
                color: "var(--ink)",
                position: "relative",
              }}
            >
              <span
                className="lw-mono"
                aria-hidden
                style={{
                  position: "absolute",
                  left: -38,
                  top: 4,
                  fontSize: 11,
                  color: "var(--ink-3)",
                  letterSpacing: "0.04em",
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              {annotateSigma(b)}
            </li>
          ))}
        </ol>
      ) : (
        <blockquote
          className="lw-pq"
          style={{ borderLeftColor: color }}
        >
          No reason narrative was generated, but SHAP factors are shown below.
        </blockquote>
      )}

      {score.top_factors.length > 0 && (
        <div
          className="lw-rule"
          style={{ marginTop: 28, paddingTop: 16 }}
        >
          <div className="lw-cap" style={{ marginBottom: 12 }}>Driving features</div>
          <div className="grid" style={{ gap: 10 }}>
            {score.top_factors.map((f) => (
              <details
                key={f.feature}
                style={{
                  borderBottom: "1px solid var(--hair)",
                  paddingBottom: 10,
                }}
              >
                <summary
                  style={{
                    listStyle: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    fontSize: 13,
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: 6,
                      height: 6,
                      background: f.contribution >= 0 ? color : "var(--rk-low)",
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ flex: 1, color: "var(--ink)" }}>
                    {humanFeature(f.feature)}
                  </span>
                  <span
                    className="lw-mono lw-tnum"
                    style={{ fontSize: 12, color: "var(--ink-3)" }}
                    title={`${f.contribution >= 0 ? "+" : ""}${f.contribution.toFixed(2)} standard deviations from the cohort mean`}
                  >
                    {f.contribution >= 0 ? "+" : ""}
                    {f.contribution.toFixed(2)}σ
                  </span>
                  <span
                    aria-hidden
                    className="lw-mono"
                    style={{ fontSize: 10, color: "var(--ink-4)" }}
                  >
                    ▸
                  </span>
                </summary>
                {FEATURE_DESCRIPTIONS[f.feature] && (
                  <div
                    className="lw-caption"
                    style={{
                      marginTop: 8,
                      paddingLeft: 20,
                      lineHeight: 1.5,
                    }}
                  >
                    {FEATURE_DESCRIPTIONS[f.feature]}
                  </div>
                )}
              </details>
            ))}
          </div>
        </div>
      )}

      <div className="lw-pq-author" style={{ marginTop: 22 }}>
        — Model output ·{" "}
        <span className="lw-mono">{score.model_version}</span>
      </div>
    </div>
  );
}
