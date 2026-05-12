import Link from "next/link";
import { api } from "@/lib/api";
import type { ScoreRow } from "@/lib/api-types";
import { RiskBadge } from "./RiskBadge";

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

function bandColor(band: string | null | undefined): string {
  switch (band) {
    case "Critical": return "var(--rk-crit)";
    case "High":     return "var(--rk-high)";
    case "Moderate": return "var(--rk-mod)";
    case "Low":      return "var(--rk-low)";
    default:         return "var(--ink-3)";
  }
}

async function getStateScores(state: string): Promise<ScoreRow[]> {
  try {
    const r = await api.scores({ state, limit: 1000 });
    return r.items;
  } catch {
    return [];
  }
}

export async function StateContextCard({
  districtId,
  state,
}: {
  districtId: number;
  state: string;
}) {
  const rows = await getStateScores(state);
  if (!rows.length) return null;

  const sorted = [...rows].sort((a, b) => b.risk_score - a.risk_score);
  const stateRank = sorted.findIndex((r) => r.district_id === districtId) + 1;
  const stateTotal = sorted.length;
  const stateAvg = Math.round(
    sorted.reduce((s, r) => s + r.risk_score, 0) / sorted.length,
  );
  const me = sorted.find((r) => r.district_id === districtId);
  const meScore = me?.risk_score ?? 0;
  const delta = meScore - stateAvg;

  const bandCounts = {
    Critical: sorted.filter((r) => r.band === "Critical").length,
    High: sorted.filter((r) => r.band === "High").length,
    Moderate: sorted.filter((r) => r.band === "Moderate").length,
    Low: sorted.filter((r) => r.band === "Low").length,
  };

  const top5 = sorted.slice(0, 5);

  return (
    <div className="lw-card">
      <div className="lw-h-section" style={{ marginBottom: 20 }}>
        State context · {titleCase(state)}
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 22 }}
      >
        <div>
          <div className="lw-cap" style={{ marginBottom: 4 }}>State rank</div>
          <div
            className="lw-serif-b lw-tnum"
            style={{ fontSize: 28, lineHeight: 1, letterSpacing: "-0.01em" }}
          >
            #{stateRank}
            <span
              className="lw-mono lw-tnum"
              style={{ fontSize: 14, color: "var(--ink-3)", marginLeft: 6 }}
            >
              /{stateTotal}
            </span>
          </div>
        </div>
        <div>
          <div className="lw-cap" style={{ marginBottom: 4 }}>State avg</div>
          <div className="lw-serif-b lw-tnum" style={{ fontSize: 28, lineHeight: 1 }}>
            {stateAvg}
          </div>
          <div
            className="lw-mono lw-tnum lw-caption"
            style={{
              marginTop: 4,
              color: delta > 0 ? "var(--rk-crit)" : "var(--rk-low)",
            }}
          >
            this district {delta > 0 ? "+" : ""}{Math.round(delta)} vs state
          </div>
        </div>
      </div>

      {/* Band distribution bar */}
      <div className="lw-cap" style={{ marginBottom: 8 }}>Band distribution</div>
      <div style={{ display: "flex", height: 8, marginBottom: 8 }}>
        {(["Critical", "High", "Moderate", "Low"] as const).map((b) => {
          const w = (bandCounts[b] / sorted.length) * 100;
          if (w === 0) return null;
          return (
            <div
              key={b}
              style={{
                width: `${w}%`,
                background: bandColor(b),
                transition: "width 240ms ease",
              }}
              title={`${b}: ${bandCounts[b]} districts`}
            />
          );
        })}
      </div>
      <div
        className="flex flex-wrap"
        style={{ gap: 12, fontSize: 11, color: "var(--ink-3)", marginBottom: 24 }}
      >
        {(["Critical", "High", "Moderate", "Low"] as const).map((b) =>
          bandCounts[b] > 0 ? (
            <span key={b} className="lw-mono lw-tnum">
              <span
                aria-hidden
                style={{
                  display: "inline-block",
                  width: 6,
                  height: 6,
                  background: bandColor(b),
                  marginRight: 6,
                  verticalAlign: "middle",
                }}
              />
              {b} {bandCounts[b]}
            </span>
          ) : null,
        )}
      </div>

      {/* Top 5 in state */}
      <div className="lw-cap" style={{ marginBottom: 10 }}>Top 5 in state</div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {top5.map((r, i) => {
          const isMe = r.district_id === districtId;
          return (
            <li
              key={r.district_id}
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr auto auto",
                gap: 12,
                padding: "9px 0",
                borderBottom: "1px solid var(--hair)",
                alignItems: "center",
                background: isMe ? "var(--paper-2)" : "transparent",
                paddingLeft: isMe ? 8 : 0,
                paddingRight: isMe ? 8 : 0,
                marginLeft: isMe ? -8 : 0,
                marginRight: isMe ? -8 : 0,
              }}
            >
              <span
                className="lw-mono lw-tnum"
                style={{ fontSize: 11, color: "var(--ink-3)", width: 18 }}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <Link
                href={`/district/${r.district_id}`}
                style={{
                  fontSize: 13,
                  color: "var(--ink)",
                  fontWeight: isMe ? 600 : 500,
                  textDecoration: isMe ? "underline" : "none",
                }}
                className="hover:underline"
              >
                {titleCase(r.district)}
                {isMe && (
                  <span
                    className="lw-cap"
                    style={{
                      marginLeft: 8,
                      padding: "1px 6px",
                      background: "var(--ink)",
                      color: "var(--paper)",
                      fontSize: 9,
                    }}
                  >
                    YOU
                  </span>
                )}
              </Link>
              <span
                className="lw-mono lw-tnum"
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: bandColor(r.band),
                }}
              >
                {r.risk_score.toFixed(0)}
              </span>
              <RiskBadge band={r.band} />
            </li>
          );
        })}
      </ol>

      {stateRank > 5 && me && (
        <div
          style={{
            marginTop: 10,
            padding: "10px 0",
            borderTop: "1px solid var(--ink)",
            display: "grid",
            gridTemplateColumns: "auto 1fr auto auto",
            gap: 12,
            alignItems: "center",
            background: "var(--paper-2)",
            paddingLeft: 8,
            paddingRight: 8,
            marginLeft: -8,
            marginRight: -8,
          }}
        >
          <span
            className="lw-mono lw-tnum"
            style={{ fontSize: 11, color: "var(--ink-3)", width: 18 }}
          >
            {String(stateRank).padStart(2, "0")}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            {titleCase(me.district)}
            <span
              className="lw-cap"
              style={{
                marginLeft: 8,
                padding: "1px 6px",
                background: "var(--ink)",
                color: "var(--paper)",
                fontSize: 9,
              }}
            >
              YOU
            </span>
          </span>
          <span
            className="lw-mono lw-tnum"
            style={{ fontSize: 13, fontWeight: 600, color: bandColor(me.band) }}
          >
            {me.risk_score.toFixed(0)}
          </span>
          <RiskBadge band={me.band} />
        </div>
      )}
    </div>
  );
}
