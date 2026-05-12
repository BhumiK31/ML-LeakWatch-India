import type { Metadata } from "next";
import { Suspense } from "react";
import { api, ApiError, API_BASE } from "@/lib/api";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import type { ScoreRow } from "@/lib/api-types";

export const metadata: Metadata = { title: "Leaderboard" };

async function getAllScores(): Promise<ScoreRow[]> {
  try {
    const r = await api.scores({ limit: 5000 });
    return r.items;
  } catch (e) {
    if (e instanceof ApiError) return [];
    return [];
  }
}

function bandsBreakdown(rows: ScoreRow[]) {
  const counts: Record<string, number> = { Critical: 0, High: 0, Moderate: 0, Low: 0 };
  for (const r of rows) {
    if (counts[r.band] !== undefined) counts[r.band] += 1;
  }
  return counts;
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) {
    if (typeof v === "string") sp.set(k, v);
  }
  const rows = await getAllScores();
  const states = Array.from(new Set(rows.map((r) => r.state))).sort();
  const breakdown = bandsBreakdown(rows);
  const totalScored = rows.length;
  const csvHref = `${API_BASE}/api/leaderboard.csv?${sp.toString()}`;

  const years = Array.from(new Set(rows.map((r) => r.year)));
  const latestYear = years.sort((a, b) => b - a)[0] ?? null;

  return (
    <div className="lw-fade-in">
      {/* Hero */}
      <section
        className="lw-wrap"
        style={{ paddingTop: 64, paddingBottom: 40 }}
      >
        <div
          className="grid items-end max-md:!grid-cols-1"
          style={{ gridTemplateColumns: "1.6fr 1fr", gap: 48 }}
        >
          <div>
            <div className="lw-dateline">
              MGNREGA · {latestYear ? `FY ${latestYear}` : "FY 2026"} · all districts ranked
            </div>
            <h1 className="lw-disp-l" style={{ marginTop: 12 }}>
              Districts ranked by leakage risk
            </h1>
            <p
              className="lw-lead"
              style={{ maxWidth: 720, marginTop: 20, color: "var(--ink-2)" }}
            >
              The full sortable list of every scored district. Filter by band,
              state, or score range. Click any row for the SHAP-explained
              drill-down, peer comparisons and a pre-filled RTI draft.
            </p>
          </div>
          <div
            style={{ borderLeft: "1px solid var(--hair)", paddingLeft: 28 }}
            className="max-md:!border-l-0 max-md:!pl-0 max-md:!border-t max-md:!pt-7"
          >
            <div className="lw-cap" style={{ marginBottom: 10 }}>
              Universe
            </div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 18 }}>
              <HeroStat label="Districts" value={totalScored.toString()} />
              <HeroStat
                label="Critical"
                value={breakdown.Critical.toString()}
                color="var(--rk-crit)"
              />
              <HeroStat
                label="High"
                value={breakdown.High.toString()}
                color="var(--rk-high)"
              />
              <HeroStat label="States" value={states.length.toString()} />
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={<div className="lw-wrap" style={{ padding: 64 }}>Loading…</div>}>
        <LeaderboardTable rows={rows} states={states} csvHref={csvHref} />
      </Suspense>
    </div>
  );
}

function HeroStat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div>
      <div className="lw-cap" style={{ marginBottom: 4 }}>
        {label}
      </div>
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
