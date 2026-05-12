import Link from "next/link";
import { RiskGauge } from "@/components/charts/RiskGauge";
import { RiskBadge } from "@/components/district/RiskBadge";
import type { DistrictDetail, TimeseriesResponse } from "@/lib/api-types";

type MetricRow = {
  label: string;
  unit?: string;
  a: number | null;
  b: number | null;
  format: (n: number) => string;
  lowerIsBetter: boolean;
};

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

function fmtFundsLakh(n: number): string {
  if (n >= 100) return `₹${(n / 100).toFixed(2)} Cr`;
  return `₹${n.toFixed(1)} L`;
}

function fmtPerHH(n: number): string {
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
}

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-IN");
}

function fmtPct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(0)}%`;
}

function fmtScore(n: number): string {
  return n.toFixed(1);
}

function bandVar(band: string | null | undefined): string {
  switch (band) {
    case "Critical":
      return "var(--rk-crit)";
    case "High":
      return "var(--rk-high)";
    case "Moderate":
      return "var(--rk-mod)";
    case "Low":
      return "var(--rk-low)";
    default:
      return "var(--ink-3)";
  }
}

function lastTwo<T>(arr: T[]): [T | null, T | null] {
  if (arr.length === 0) return [null, null];
  return [arr[0], arr[arr.length - 1]];
}

function buildRows(
  detailA: DistrictDetail,
  detailB: DistrictDetail,
  tsA: TimeseriesResponse,
  tsB: TimeseriesResponse
): MetricRow[] {
  const aLast = tsA.points[tsA.points.length - 1] ?? null;
  const bLast = tsB.points[tsB.points.length - 1] ?? null;
  const [aFirst, aFinal] = lastTwo(tsA.points);
  const [bFirst, bFinal] = lastTwo(tsB.points);

  const perHH = (funds: number | null, hh: number | null): number | null =>
    funds && hh && hh > 0 ? (funds * 1e5) / hh : null;

  const growth = (
    first: { funds: number | null } | null,
    last: { funds: number | null } | null
  ): number | null =>
    first?.funds && last?.funds && first.funds > 0
      ? ((last.funds - first.funds) / first.funds) * 100
      : null;

  return [
    {
      label: "Risk score",
      a: detailA.latest_score?.risk_score ?? null,
      b: detailB.latest_score?.risk_score ?? null,
      format: fmtScore,
      lowerIsBetter: true,
    },
    {
      label: "Latest funds",
      a: aLast?.funds ?? null,
      b: bLast?.funds ?? null,
      format: fmtFundsLakh,
      lowerIsBetter: false,
    },
    {
      label: "Households worked",
      a: aLast?.households_worked ?? null,
      b: bLast?.households_worked ?? null,
      format: fmtInt,
      lowerIsBetter: false,
    },
    {
      label: "Per household",
      a: perHH(aLast?.funds ?? null, aLast?.households_worked ?? null),
      b: perHH(bLast?.funds ?? null, bLast?.households_worked ?? null),
      format: fmtPerHH,
      lowerIsBetter: true,
    },
    {
      label: "Fund growth",
      unit: tsA.points.length > 1 ? "since start" : "—",
      a: growth(aFirst, aFinal),
      b: growth(bFirst, bFinal),
      format: fmtPct,
      lowerIsBetter: true,
    },
    {
      label: "Population",
      a: detailA.population ?? null,
      b: detailB.population ?? null,
      format: fmtInt,
      lowerIsBetter: false,
    },
  ];
}

function leaderClass(row: MetricRow): "a" | "b" | "tie" | "na" {
  if (row.a === null || row.b === null) return "na";
  if (row.a === row.b) return "tie";
  const aWins = row.lowerIsBetter ? row.a < row.b : row.a > row.b;
  return aWins ? "a" : "b";
}

export function HeadToHead({
  detailA,
  detailB,
  tsA,
  tsB,
}: {
  detailA: DistrictDetail;
  detailB: DistrictDetail;
  tsA: TimeseriesResponse;
  tsB: TimeseriesResponse;
}) {
  const rows = buildRows(detailA, detailB, tsA, tsB);
  const colorA = bandVar(detailA.latest_score?.band);
  const colorB = bandVar(detailB.latest_score?.band);

  return (
    <div>
      <div
        className="grid items-stretch max-md:!grid-cols-1"
        style={{
          gridTemplateColumns: "1fr auto 1fr",
          gap: 32,
          marginBottom: 36,
        }}
      >
        <DistrictHero detail={detailA} accent={colorA} side="A" />
        <div
          className="flex flex-col items-center justify-center max-md:!hidden"
          style={{ minWidth: 60 }}
        >
          <span
            className="lw-serif-b"
            style={{ fontSize: 22, color: "var(--ink-3)", letterSpacing: "0.04em" }}
          >
            vs
          </span>
        </div>
        <DistrictHero detail={detailB} accent={colorB} side="B" />
      </div>

      <div className="lw-h-section" style={{ marginBottom: 16 }}>
        Head-to-head
      </div>

      <div
        style={{
          border: "1px solid var(--hair)",
          background: "var(--surface)",
          overflow: "hidden",
        }}
      >
        {rows.map((row, i) => {
          const leader = leaderClass(row);
          const aLead = leader === "a";
          const bLead = leader === "b";
          return (
            <div
              key={row.label}
              className="grid items-center"
              style={{
                gridTemplateColumns: "1fr 200px 1fr",
                padding: "14px 20px",
                borderBottom: i < rows.length - 1 ? "1px solid var(--hair)" : "none",
                background: i % 2 === 0 ? "transparent" : "color-mix(in srgb, var(--paper-2) 50%, transparent)",
              }}
            >
              <div className="text-right" style={{ paddingRight: 24 }}>
                <span
                  className="lw-tnum lw-serif-b"
                  style={{
                    fontSize: 20,
                    color: aLead ? colorA : "var(--ink-2)",
                    fontWeight: aLead ? 600 : 400,
                  }}
                >
                  {row.a !== null ? row.format(row.a) : "—"}
                </span>
                {aLead && (
                  <span
                    aria-hidden
                    className="lw-mono"
                    style={{ marginLeft: 8, color: colorA, fontSize: 12 }}
                  >
                    ◀
                  </span>
                )}
              </div>
              <div className="text-center">
                <div
                  className="lw-cap"
                  style={{ marginBottom: 0, color: "var(--ink-3)" }}
                >
                  {row.label}
                </div>
                {row.unit && (
                  <div
                    className="lw-caption"
                    style={{ fontSize: 10, color: "var(--ink-4)", marginTop: 2 }}
                  >
                    {row.unit}
                  </div>
                )}
              </div>
              <div style={{ paddingLeft: 24 }}>
                {bLead && (
                  <span
                    aria-hidden
                    className="lw-mono"
                    style={{ marginRight: 8, color: colorB, fontSize: 12 }}
                  >
                    ▶
                  </span>
                )}
                <span
                  className="lw-tnum lw-serif-b"
                  style={{
                    fontSize: 20,
                    color: bLead ? colorB : "var(--ink-2)",
                    fontWeight: bLead ? 600 : 400,
                  }}
                >
                  {row.b !== null ? row.format(row.b) : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Verdict detailA={detailA} detailB={detailB} rows={rows} />
    </div>
  );
}

function DistrictHero({
  detail,
  accent,
  side,
}: {
  detail: DistrictDetail;
  accent: string;
  side: "A" | "B";
}) {
  const latest = detail.latest_score;
  return (
    <Link
      href={`/district/${detail.id}`}
      className="lw-card-flat block transition-colors"
      style={{
        padding: 24,
        textDecoration: "none",
        color: "inherit",
        borderTop: `3px solid ${accent}`,
      }}
    >
      <div className="flex items-baseline justify-between" style={{ marginBottom: 14 }}>
        <div className="lw-cap" style={{ color: accent }}>
          District {side}
        </div>
        <span
          className="lw-mono lw-caption"
          style={{ fontSize: 10, color: "var(--ink-4)" }}
        >
          id · {String(detail.id).padStart(5, "0")}
        </span>
      </div>

      <div className="lw-serif-b" style={{ fontSize: 28, lineHeight: 1.1, letterSpacing: "-0.01em" }}>
        {titleCase(detail.name)}
      </div>
      <div
        className="lw-caption"
        style={{ marginTop: 4, fontSize: 13, color: "var(--ink-3)" }}
      >
        {titleCase(detail.state)}
        {detail.population
          ? ` · ${detail.population.toLocaleString("en-IN")} population`
          : ""}
      </div>

      <div
        className="flex items-center"
        style={{ marginTop: 20, gap: 18 }}
      >
        {latest ? (
          <>
            <RiskGauge score={latest.risk_score} band={latest.band} size={120} />
            <div>
              <div className="lw-cap" style={{ marginBottom: 4 }}>Band</div>
              <RiskBadge band={latest.band} />
              <div className="lw-caption" style={{ marginTop: 12, fontSize: 11 }}>
                FY {latest.year} · model {latest.model_version}
              </div>
            </div>
          </>
        ) : (
          <div className="lw-caption" style={{ padding: "16px 0" }}>No score yet.</div>
        )}
      </div>
    </Link>
  );
}

function Verdict({
  detailA,
  detailB,
  rows,
}: {
  detailA: DistrictDetail;
  detailB: DistrictDetail;
  rows: MetricRow[];
}) {
  let aWins = 0;
  let bWins = 0;
  for (const r of rows) {
    const l = leaderClass(r);
    if (l === "a") aWins++;
    if (l === "b") bWins++;
  }
  const total = aWins + bWins;
  if (!total) return null;

  const aRiskier =
    (detailA.latest_score?.risk_score ?? 0) >
    (detailB.latest_score?.risk_score ?? 0);
  const riskier = aRiskier ? detailA : detailB;
  const safer = aRiskier ? detailB : detailA;
  const gap = Math.abs(
    (detailA.latest_score?.risk_score ?? 0) -
      (detailB.latest_score?.risk_score ?? 0)
  );

  return (
    <div
      className="lw-card-flat"
      style={{
        marginTop: 24,
        padding: 20,
        borderLeft: `3px solid ${bandVar(riskier.latest_score?.band)}`,
        background: "var(--surface)",
      }}
    >
      <div className="lw-dateline" style={{ marginBottom: 8 }}>
        Read this in one line
      </div>
      <p
        className="lw-prose-p"
        style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}
      >
        On the latest scoring,{" "}
        <strong style={{ color: bandVar(riskier.latest_score?.band) }}>
          {titleCase(riskier.name)}
        </strong>{" "}
        sits{" "}
        <span className="lw-tnum lw-serif-b">{gap.toFixed(1)}</span> points
        higher on the leakage-risk index than{" "}
        <strong>{titleCase(safer.name)}</strong>. Across the six metrics above,{" "}
        <span className="lw-tnum">{aWins}</span> favour {titleCase(detailA.name)} and{" "}
        <span className="lw-tnum">{bWins}</span> favour {titleCase(detailB.name)}.
      </p>
    </div>
  );
}
