import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge } from "@/components/district/RiskBadge";
import { IndiaMapClient } from "@/components/map/IndiaMapClient";
import { FilterBar } from "@/components/filters/FilterBar";
import { MapLegend } from "@/components/map/MapLegend";
import type { ScoreRow } from "@/lib/api-types";

export const metadata: Metadata = {
  title: "Explore",
  description: "Explore district-level leakage risk across India.",
};

async function fetchScores(params: URLSearchParams): Promise<ScoreRow[]> {
  try {
    const res = await api.scores({
      scheme: params.get("scheme") ?? undefined,
      year: params.get("year") ? Number(params.get("year")) : undefined,
      state: params.get("state") ?? undefined,
      min_risk: params.get("min_risk") ? Number(params.get("min_risk")) : undefined,
      limit: 1500,
    });
    const band = params.get("band");
    return band ? res.items.filter((i) => i.band === band) : res.items;
  } catch (e) {
    if (e instanceof ApiError) return [];
    return [];
  }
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

async function MapAndList({ sp }: { sp: URLSearchParams }) {
  const scores = await fetchScores(sp);
  const top = [...scores].sort((a, b) => b.risk_score - a.risk_score).slice(0, 20);

  return (
    <div
      className="lw-explore-grid grid"
      style={{ gridTemplateColumns: "1fr 360px", gap: 32 }}
    >
      <div
        className="lw-card-flat lw-hero-map"
        style={{ position: "relative", padding: 28, background: "var(--surface)" }}
      >
        <div
          className="flex items-baseline justify-between"
          style={{ marginBottom: 20, gap: 16 }}
        >
          <div>
            <div
              className="lw-serif-b"
              style={{ fontSize: 18, letterSpacing: "-0.01em" }}
            >
              District risk scores
            </div>
            <div className="lw-caption" style={{ marginTop: 5 }}>
              Hover a district for its band · click for the drill-down.
            </div>
          </div>
          <div
            className="lw-cap lw-tnum"
            style={{ whiteSpace: "nowrap" }}
          >
            <span style={{ color: "var(--ink-2)" }}>{scores.length}</span>{" "}
            districts
          </div>
        </div>
        <div className="relative">
          <IndiaMapClient scores={scores} height="640px" />
          <div className="absolute top-3 right-3 z-[400]">
            <MapLegend />
          </div>
        </div>
        <div
          className="lw-rule flex flex-wrap items-center justify-between"
          style={{ marginTop: 18, paddingTop: 14, gap: 12 }}
        >
          <div className="lw-cap">
            <span style={{ color: "var(--ink-2)" }}>SOURCE</span> · nrega.nic.in MIS · model v0.4.2-mgnrega
          </div>
          <div className="lw-cap" style={{ color: "var(--ink-3)" }}>
            click a dot to drill down
          </div>
        </div>
      </div>

      <aside>
        <div
          className="lw-card-flat"
          style={{ padding: 0, background: "var(--surface)" }}
        >
          <div
            style={{
              padding: "20px 24px",
              borderBottom: "1px solid var(--ink)",
              background: "var(--paper)",
            }}
          >
            <div className="flex items-baseline justify-between" style={{ gap: 12 }}>
              <div className="lw-cap">
                Top {top.length} flagged
              </div>
              <div className="lw-cap" style={{ color: "var(--ink-3)" }}>
                by risk score
              </div>
            </div>
            <div
              className="lw-serif-b"
              style={{ fontSize: 18, marginTop: 6, letterSpacing: "-0.01em" }}
            >
              Highest risk scores
            </div>
          </div>
          {top.length === 0 ? (
            <div
              style={{ padding: 32, textAlign: "center" }}
            >
              <div
                className="lw-caption"
                style={{ color: "var(--ink-3)" }}
              >
                No results for these filters.
              </div>
              <div
                className="lw-caption"
                style={{ color: "var(--ink-4)", marginTop: 6, fontSize: 11 }}
              >
                Try adjusting the year, state, or band.
              </div>
            </div>
          ) : (
            <ul
              className="m-0 list-none p-0 overflow-auto"
              style={{ maxHeight: 620 }}
            >
              {top.map((s, i) => (
                <li
                  key={`${s.district_id}-${s.year}`}
                  className="lw-explore-row"
                  style={{ borderBottom: "1px solid var(--hair)" }}
                >
                  <Link
                    href={`/district/${s.district_id}`}
                    className="block"
                    style={{ padding: "16px 24px" }}
                  >
                    <div className="flex items-start" style={{ gap: 14 }}>
                      <div
                        className="lw-mono lw-tnum"
                        style={{
                          fontSize: 11,
                          color: "var(--ink-3)",
                          width: 22,
                          paddingTop: 2,
                          flexShrink: 0,
                        }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className="flex items-baseline justify-between"
                          style={{ gap: 12 }}
                        >
                          <span
                            style={{
                              fontWeight: 500,
                              fontSize: 14,
                              color: "var(--ink)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {s.district}
                          </span>
                          <span
                            className="lw-serif-b lw-tnum"
                            style={{
                              color: bandColor(s.band),
                              fontSize: 18,
                              lineHeight: 1,
                              flexShrink: 0,
                            }}
                          >
                            {s.risk_score.toFixed(0)}
                          </span>
                        </div>
                        <div
                          className="flex items-center justify-between"
                          style={{ marginTop: 6, gap: 10 }}
                        >
                          <span className="lw-caption">{s.state}</span>
                          <RiskBadge band={s.band} />
                        </div>
                      </div>
                      <span
                        className="lw-explore-arrow lw-mono"
                        aria-hidden
                        style={{
                          fontSize: 14,
                          color: "var(--ink-4)",
                          paddingTop: 2,
                          flexShrink: 0,
                        }}
                      >
                        →
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

async function getFilterOptions(): Promise<{ states: string[]; years: number[] }> {
  try {
    const res = await api.scores({ limit: 1500 });
    const states = Array.from(new Set(res.items.map((i) => i.state))).sort();
    const years = Array.from(new Set(res.items.map((i) => i.year))).sort((a, b) => b - a);
    return { states, years };
  } catch {
    return { states: [], years: [] };
  }
}

async function FilterBarAsync() {
  const { states, years } = await getFilterOptions();
  return <FilterBar states={states} years={years} />;
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") params.set(k, v);
  }
  return (
    <div className="lw-fade-in">
      {/* HERO */}
      <section
        className="lw-wrap"
        style={{ paddingTop: 80, paddingBottom: 56 }}
      >
        <div
          className="flex items-center"
          style={{ gap: 10, marginBottom: 24 }}
        >
          <span className="lw-live-dot" aria-hidden />
          <span className="lw-cap">
            Live · 707 districts · 6,363 score-rows
          </span>
        </div>
        <h1
          className="lw-disp-l"
          style={{ marginBottom: 0, maxWidth: 880 }}
        >
          Explore district risk
        </h1>
        <p
          className="lw-lead"
          style={{
            maxWidth: 720,
            marginTop: 24,
            color: "var(--ink-2)",
          }}
        >
          Filter by scheme, year, state, and risk band. Hover a dot for the score,
          click for the full drill-down with SHAP factors and a ten-year trend.
        </p>
      </section>

      {/* MAP + FILTERS */}
      <section
        className="lw-wrap"
        style={{ paddingBottom: 96 }}
      >
        <div
          className="lw-explore-shell grid"
          style={{ gridTemplateColumns: "260px 1fr", gap: 56 }}
        >
          <aside
            className="lw-explore-aside"
            style={{
              borderRight: "1px solid var(--hair)",
              paddingRight: 32,
            }}
          >
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: 22 }}
            >
              <div className="lw-eyebrow">Filters</div>
            </div>
            <Suspense fallback={<Skeleton className="w-full h-10" />}>
              <FilterBarAsync />
            </Suspense>
          </aside>

          <div>
            <Suspense
              fallback={<Skeleton className="w-full" style={{ height: 720 }} />}
            >
              <MapAndList sp={params} />
            </Suspense>
          </div>
        </div>
      </section>
    </div>
  );
}
