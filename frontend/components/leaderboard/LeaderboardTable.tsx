"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RiskBadge } from "@/components/district/RiskBadge";
import { cleanupReason } from "@/lib/reason";
import type { ScoreRow } from "@/lib/api-types";

const BANDS = ["Critical", "High", "Moderate", "Low"] as const;
type Band = (typeof BANDS)[number];

type SortKey = "rank" | "district" | "state" | "score-desc" | "score-asc";

function bandColor(band: string | null | undefined): string {
  switch (band) {
    case "Critical": return "var(--rk-crit)";
    case "High":     return "var(--rk-high)";
    case "Moderate": return "var(--rk-mod)";
    case "Low":      return "var(--rk-low)";
    default:         return "var(--ink)";
  }
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

const PAGE_SIZE = 25;

export function LeaderboardTable({
  rows,
  states,
  csvHref,
}: {
  rows: ScoreRow[];
  states: string[];
  csvHref: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initial = React.useMemo(() => {
    const sp = new URLSearchParams(searchParams.toString());
    return {
      band: (sp.get("band") as Band | null) ?? null,
      state: sp.get("state"),
      q: sp.get("q") ?? "",
      minRisk: sp.get("min_risk") ? Number(sp.get("min_risk")) : 0,
      sort: (sp.get("sort") as SortKey | null) ?? "rank",
      page: sp.get("page") ? Math.max(1, Number(sp.get("page"))) : 1,
    };
  }, [searchParams]);

  const [band, setBand] = React.useState<Band | null>(initial.band);
  const [state, setState] = React.useState<string | null>(initial.state);
  const [q, setQ] = React.useState(initial.q);
  const [minRisk, setMinRisk] = React.useState<number>(initial.minRisk);
  const [sort, setSort] = React.useState<SortKey>(initial.sort);
  const [page, setPage] = React.useState<number>(initial.page);

  React.useEffect(() => {
    const next = new URLSearchParams();
    if (band) next.set("band", band);
    if (state) next.set("state", state);
    if (q.trim()) next.set("q", q.trim());
    if (minRisk > 0) next.set("min_risk", String(minRisk));
    if (sort !== "rank") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));
    const qs = next.toString();
    router.replace(qs ? `/leaderboard?${qs}` : "/leaderboard", { scroll: false });
  }, [band, state, q, minRisk, sort, page, router]);

  const ranked = React.useMemo(
    () => rows.map((r, i) => ({ ...r, rank: i + 1 })),
    [rows],
  );

  const filtered = React.useMemo(() => {
    const needle = q.trim().toUpperCase();
    return ranked.filter((r) => {
      if (band && r.band !== band) return false;
      if (state && r.state !== state) return false;
      if (needle && !r.district.includes(needle) && !r.state.includes(needle)) return false;
      if (minRisk > 0 && r.risk_score < minRisk) return false;
      return true;
    });
  }, [ranked, band, state, q, minRisk]);

  const sorted = React.useMemo(() => {
    const copy = [...filtered];
    switch (sort) {
      case "district": copy.sort((a, b) => a.district.localeCompare(b.district)); break;
      case "state":    copy.sort((a, b) => a.state.localeCompare(b.state) || a.rank - b.rank); break;
      case "score-asc":  copy.sort((a, b) => a.risk_score - b.risk_score); break;
      case "score-desc": copy.sort((a, b) => b.risk_score - a.risk_score); break;
      default: copy.sort((a, b) => a.rank - b.rank);
    }
    return copy;
  }, [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paged = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const criticalCount = filtered.filter((r) => r.band === "Critical").length;
  const highCount = filtered.filter((r) => r.band === "High").length;
  const moderateCount = filtered.filter((r) => r.band === "Moderate").length;
  const lowCount = filtered.filter((r) => r.band === "Low").length;
  const avgScore = filtered.length
    ? Math.round(filtered.reduce((s, r) => s + r.risk_score, 0) / filtered.length)
    : 0;

  const resetAll = () => {
    setBand(null);
    setState(null);
    setQ("");
    setMinRisk(0);
    setSort("rank");
    setPage(1);
  };

  const activeFilterCount =
    (band ? 1 : 0) + (state ? 1 : 0) + (q.trim() ? 1 : 0) + (minRisk > 0 ? 1 : 0);

  return (
    <>
      {/* Live stats strip */}
      <section className="lw-wrap" style={{ paddingTop: 8, paddingBottom: 24 }}>
        <div
          className="grid"
          style={{
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: 0,
            borderTop: "1px solid var(--ink)",
            borderBottom: "1px solid var(--hair)",
          }}
        >
          <MiniStat label="In view" value={sorted.length.toString()} />
          <MiniStat label="Critical" value={criticalCount.toString()} color="var(--rk-crit)" />
          <MiniStat label="High" value={highCount.toString()} color="var(--rk-high)" />
          <MiniStat label="Moderate" value={moderateCount.toString()} color="var(--rk-mod)" />
          <MiniStat label="Avg score" value={avgScore.toString()} />
        </div>
      </section>

      {/* Filter bar */}
      <section className="lw-wrap">
        <div
          style={{
            borderBottom: "1px solid var(--hair)",
            paddingTop: 16,
            paddingBottom: 16,
          }}
        >
          <div className="flex flex-wrap items-center" style={{ gap: 12 }}>
            <span className="lw-eyebrow" style={{ marginRight: 4 }}>
              Filter
            </span>

            {/* Search */}
            <div style={{ position: "relative" }}>
              <input
                type="search"
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                placeholder="Search district or state…"
                aria-label="Search"
                style={{
                  height: 32,
                  width: 240,
                  padding: "0 12px 0 28px",
                  border: "1px solid var(--hair-2)",
                  background: "var(--surface)",
                  fontSize: 12,
                  color: "var(--ink)",
                  borderRadius: 0,
                  fontFamily: "var(--font-sans)",
                  outline: "none",
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = "var(--ink)"; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--hair-2)"; }}
              />
              <span
                aria-hidden
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: 12,
                  color: "var(--ink-3)",
                  pointerEvents: "none",
                }}
              >
                ⌕
              </span>
            </div>

            <span aria-hidden style={{ width: 1, height: 22, background: "var(--hair)", margin: "0 4px" }} />

            {/* Band chips */}
            <span className="lw-cap">Band</span>
            <button
              type="button"
              data-active={!band}
              onClick={() => { setBand(null); setPage(1); }}
              className="lw-chip"
            >
              All
            </button>
            {BANDS.map((b) => (
              <button
                key={b}
                type="button"
                data-active={band === b}
                onClick={() => { setBand(band === b ? null : b); setPage(1); }}
                className="lw-chip"
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    background: bandColor(b),
                    display: "inline-block",
                  }}
                  aria-hidden
                />
                {b}
              </button>
            ))}

            <span aria-hidden style={{ width: 1, height: 22, background: "var(--hair)", margin: "0 4px" }} />

            {/* State select */}
            <span className="lw-cap">State</span>
            <select
              value={state ?? ""}
              onChange={(e) => { setState(e.target.value || null); setPage(1); }}
              style={{
                height: 32,
                padding: "0 12px",
                border: "1px solid var(--hair-2)",
                background: "var(--surface)",
                fontSize: 12,
                color: "var(--ink)",
                borderRadius: 0,
                fontFamily: "var(--font-sans)",
                cursor: "pointer",
                outline: "none",
                maxWidth: 180,
              }}
            >
              <option value="">All states</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>

            <span aria-hidden style={{ width: 1, height: 22, background: "var(--hair)", margin: "0 4px" }} />

            {/* Sort */}
            <span className="lw-cap">Sort</span>
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value as SortKey); setPage(1); }}
              style={{
                height: 32,
                padding: "0 12px",
                border: "1px solid var(--hair-2)",
                background: "var(--surface)",
                fontSize: 12,
                color: "var(--ink)",
                borderRadius: 0,
                fontFamily: "var(--font-sans)",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="rank">Rank ↑</option>
              <option value="score-desc">Score ↓</option>
              <option value="score-asc">Score ↑</option>
              <option value="district">District A–Z</option>
              <option value="state">State A–Z</option>
            </select>

            <div className="ml-auto flex items-center" style={{ gap: 14 }}>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="lw-btn lw-btn-ghost lw-btn-sm"
                >
                  Reset · {activeFilterCount}
                </button>
              )}
              <a
                href={csvHref}
                target="_blank"
                rel="noreferrer"
                className="lw-btn lw-btn-ghost lw-btn-sm"
              >
                ↓ Export CSV
              </a>
            </div>
          </div>

          {/* Min risk slider — secondary row */}
          <div className="flex items-center" style={{ gap: 12, marginTop: 14 }}>
            <span className="lw-cap">Min score</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={minRisk}
              onChange={(e) => { setMinRisk(Number(e.target.value)); setPage(1); }}
              className="lw-filter-range"
              style={{ maxWidth: 240 }}
            />
            <span
              className="lw-mono lw-tnum"
              style={{ fontSize: 12, color: "var(--ink)", minWidth: 32 }}
            >
              {minRisk}
            </span>
            <span className="lw-caption" style={{ marginLeft: 8 }}>
              Filter to scores at or above this threshold
            </span>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="lw-wrap" style={{ paddingBottom: 56 }}>
        {sorted.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center"
            style={{ padding: "96px 24px" }}
          >
            <div
              className="lw-mono"
              style={{ fontSize: 32, color: "var(--ink-3)", marginBottom: 18 }}
            >
              ∅
            </div>
            <div className="lw-serif-b" style={{ fontSize: 22, marginBottom: 10 }}>
              No districts match these filters
            </div>
            <div className="lw-caption" style={{ marginBottom: 24, maxWidth: 360 }}>
              Try removing a filter or broadening the search.
            </div>
            <button type="button" onClick={resetAll} className="lw-btn lw-btn-ghost">
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="lw-tbl">
              <thead>
                <tr>
                  <th className="col-rank">Rank</th>
                  <th>District</th>
                  <th>State</th>
                  <th className="num">Risk score</th>
                  <th style={{ width: 220 }}>Distribution</th>
                  <th>Band</th>
                  <th style={{ width: 40 }} aria-label="open" />
                </tr>
              </thead>
              <tbody>
                {paged.map((e) => (
                  <tr key={`${e.district_id}-${e.year}`}>
                    <td className="col-rank">{String(e.rank).padStart(2, "0")}</td>
                    <td>
                      <Link
                        href={`/district/${e.district_id}`}
                        className="block hover:underline"
                        style={{ fontWeight: 500, color: "var(--ink)" }}
                      >
                        {titleCase(e.district)}
                      </Link>
                      {e.reason && (
                        <div
                          className="lw-caption"
                          style={{
                            marginTop: 4,
                            fontSize: 11,
                            lineHeight: 1.4,
                            color: "var(--ink-3)",
                            maxWidth: 480,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            display: "-webkit-box",
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: "vertical",
                          }}
                        >
                          {cleanupReason(e.reason)}
                        </div>
                      )}
                    </td>
                    <td style={{ color: "var(--ink-2)" }}>{titleCase(e.state)}</td>
                    <td
                      className="num lw-mono lw-tnum"
                      style={{ fontWeight: 600, fontSize: 16, color: bandColor(e.band) }}
                    >
                      {e.risk_score.toFixed(0)}
                    </td>
                    <td>
                      <div
                        style={{
                          position: "relative",
                          height: 6,
                          background: "var(--chip)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            inset: 0,
                            right: "auto",
                            width: `${Math.max(2, Math.min(100, e.risk_score))}%`,
                            background: bandColor(e.band),
                            transition: "width 240ms ease",
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <RiskBadge band={e.band} />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Link
                        href={`/district/${e.district_id}`}
                        aria-label={`Open ${e.district}`}
                        style={{ fontSize: 14, color: "var(--ink-3)" }}
                      >
                        →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {sorted.length > PAGE_SIZE && (
          <div
            className="flex items-center justify-between flex-wrap"
            style={{ marginTop: 28, gap: 16 }}
          >
            <div className="lw-mono lw-caption" style={{ letterSpacing: "0.04em" }}>
              page <span className="lw-tnum">{safePage}</span> /{" "}
              <span className="lw-tnum">{totalPages}</span> · showing{" "}
              <span className="lw-tnum">
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)}
              </span>{" "}
              of <span className="lw-tnum">{sorted.length}</span>
            </div>
            <div className="flex items-center" style={{ gap: 6 }}>
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={safePage === 1}
                className="lw-btn lw-btn-ghost lw-btn-sm"
                style={{ opacity: safePage === 1 ? 0.4 : 1 }}
              >
                « First
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="lw-btn lw-btn-ghost lw-btn-sm"
                style={{ opacity: safePage === 1 ? 0.4 : 1 }}
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="lw-btn lw-btn-ghost lw-btn-sm"
                style={{ opacity: safePage === totalPages ? 0.4 : 1 }}
              >
                Next →
              </button>
              <button
                type="button"
                onClick={() => setPage(totalPages)}
                disabled={safePage === totalPages}
                className="lw-btn lw-btn-ghost lw-btn-sm"
                style={{ opacity: safePage === totalPages ? 0.4 : 1 }}
              >
                Last »
              </button>
            </div>
          </div>
        )}

        <div
          className="lw-rule flex justify-between flex-wrap"
          style={{ marginTop: 32, paddingTop: 18, gap: 16 }}
        >
          <div className="lw-mono lw-caption" style={{ letterSpacing: "0.04em" }}>
            sort: {sort.replace(/-/g, " · ")} · <span className="lw-tnum">{rows.length}</span> scored districts indexed
          </div>
          <div className="lw-mono lw-caption" style={{ letterSpacing: "0.04em" }}>
            critical {criticalCount} · high {highCount} · moderate {moderateCount} · low {lowCount}
          </div>
        </div>
      </section>
    </>
  );
}

function MiniStat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div
      style={{
        padding: "20px 18px",
        borderRight: "1px solid var(--hair)",
      }}
    >
      <div className="lw-cap" style={{ marginBottom: 6 }}>{label}</div>
      <div
        className="lw-serif-b lw-tnum"
        style={{
          fontSize: 28,
          lineHeight: 1,
          letterSpacing: "-0.015em",
          color: color ?? "var(--ink)",
        }}
      >
        {value}
      </div>
    </div>
  );
}
