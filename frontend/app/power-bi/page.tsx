import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Building2,
  Gauge,
  MoreHorizontal,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge } from "@/components/district/RiskBadge";
import { CountUp } from "./CountUp";
import type {
  DriftReport,
  Hotspot,
  LeaderboardEntry,
  MethodologyResponse,
  ScoreFilterResponse,
} from "@/lib/api-types";
import {
  DriftBarChart,
  MiniBar,
  RiskBandDonut,
  RiskDistributionColumn,
  Sparkline,
  StateAverageRiskChart,
  StateRiskBarChart,
} from "./Charts";

export const metadata: Metadata = {
  title: "Power BI Dashboard · LeakWatch",
  description: "Single-page Power BI report view of LeakWatch's risk scores and model health.",
};

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError) return fallback;
    return fallback;
  }
}

/* ------------------------- Primitives ------------------------- */

function Tile({
  title,
  subtitle,
  action,
  children,
  className = "",
  delay = 0,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <section
      className={`group/tile flex min-h-0 flex-col overflow-hidden rounded-sm border border-[#E1DFDD] bg-white shadow-[0_0.3px_0.9px_rgba(0,0,0,0.07),0_1.6px_3.6px_rgba(0,0,0,0.05)] transition-all duration-200 ease-out hover:-translate-y-px hover:border-[#118DFF]/60 hover:shadow-[0_1.2px_3.6px_rgba(17,141,255,0.12),0_6.4px_14.4px_rgba(17,141,255,0.08)] active:translate-y-0 dark:border-[#3B3A39] dark:bg-[#252423] dark:hover:border-[#3F8DD9] ${className}`}
      style={{
        animation: "lw-pbi-tile-pop 420ms cubic-bezier(0.16,1,0.3,1) both",
        animationDelay: `${delay}ms`,
      }}
    >
      <header className="flex shrink-0 items-start justify-between gap-2 border-b border-[#F3F2F1] px-3 pt-2 pb-1.5 dark:border-[#323130]">
        <div className="min-w-0">
          <h3 className="truncate text-[11.5px] font-semibold uppercase tracking-wide text-[#252423] transition-colors group-hover/tile:text-[#106EBE] dark:text-[#F3F2F1] dark:group-hover/tile:text-[#9BC8FF]">
            {title}
          </h3>
          {subtitle && (
            <p className="truncate text-[10px] text-[#605E5C] dark:text-[#A19F9D]">{subtitle}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 -translate-y-0.5 opacity-0 transition-all duration-200 group-hover/tile:translate-y-0 group-hover/tile:opacity-100">
          {action}
          <button
            type="button"
            tabIndex={-1}
            aria-label="More options"
            className="rounded-sm p-0.5 text-[#605E5C] transition-colors hover:bg-[#F3F2F1] hover:text-[#252423] active:scale-95 dark:text-[#A19F9D] dark:hover:bg-[#323130] dark:hover:text-[#F3F2F1]"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div className="flex-1 min-h-0 p-2">{children}</div>
    </section>
  );
}

function Kpi({
  icon: Icon,
  label,
  numericValue,
  decimals = 0,
  delta,
  deltaTone,
  color = "#118DFF",
  sparkValues,
  delay = 0,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  numericValue: number;
  decimals?: number;
  delta?: string;
  deltaTone?: "neutral" | "warn" | "good" | "bad";
  color?: string;
  sparkValues?: number[];
  delay?: number;
}) {
  const deltaClasses: Record<NonNullable<typeof deltaTone>, string> = {
    neutral: "text-[#605E5C] bg-[#F3F2F1] dark:text-[#A19F9D] dark:bg-[#2B2B2B]",
    good: "text-[#0F6E2E] bg-[#DFF6E4]",
    warn: "text-[#B6651B] bg-[#FCE9D5]",
    bad: "text-[#9F1F2B] bg-[#FBD8DC]",
  };
  return (
    <section
      className="group relative flex min-h-0 flex-col overflow-hidden rounded-sm border border-[#E1DFDD] bg-white shadow-[0_0.3px_0.9px_rgba(0,0,0,0.07),0_1.6px_3.6px_rgba(0,0,0,0.05)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_1.2px_3.6px_rgba(17,141,255,0.12),0_6.4px_14.4px_rgba(17,141,255,0.08)] active:translate-y-0 active:scale-[0.997] dark:border-[#3B3A39] dark:bg-[#252423]"
      style={{
        animation: "lw-pbi-tile-pop 420ms cubic-bezier(0.16,1,0.3,1) both",
        animationDelay: `${delay}ms`,
        borderColor: undefined,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 origin-left"
        style={{
          background: color,
          animation: "lw-pbi-accent-grow 600ms cubic-bezier(0.16,1,0.3,1) both",
          animationDelay: `${delay + 80}ms`,
        }}
      />
      <div className="flex items-start justify-between px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-sm transition-transform duration-200 group-hover:scale-110 group-hover:rotate-[3deg]"
            style={{ background: `${color}1F`, color }}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#605E5C] dark:text-[#A19F9D]">
            {label}
          </span>
        </div>
        <button
          type="button"
          aria-label="More"
          tabIndex={-1}
          className="-translate-y-0.5 rounded-sm p-0.5 text-[#605E5C] opacity-0 transition-all duration-200 hover:bg-[#F3F2F1] active:scale-95 group-hover:translate-y-0 group-hover:opacity-100 dark:hover:bg-[#323130]"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-end justify-between px-3 pt-1.5 pb-2">
        <div className="leading-none">
          <div className="text-[28px] font-semibold tabular-nums leading-none text-[#252423] transition-colors group-hover:text-[#106EBE] dark:text-[#F3F2F1] dark:group-hover:text-[#9BC8FF]">
            <CountUp value={numericValue} decimals={decimals} duration={750} />
          </div>
          {delta && (
            <span
              className={`mt-1.5 inline-block rounded-sm px-1.5 py-0.5 text-[9.5px] font-medium opacity-0 ${deltaClasses[deltaTone ?? "neutral"]}`}
              style={{
                animation: "lw-pbi-fade-in-up 400ms ease-out both",
                animationDelay: `${delay + 320}ms`,
              }}
            >
              {delta}
            </span>
          )}
        </div>
        {sparkValues && sparkValues.length > 1 && (
          <div style={{ animation: "lw-pbi-fade-in-up 500ms ease-out both", animationDelay: `${delay + 220}ms` }}>
            <Sparkline values={sparkValues} color={color} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------- Body ------------------------- */

async function ReportBody() {
  const [method, scoresResp, hotspots, drift, leaderboard]: [
    MethodologyResponse | null,
    ScoreFilterResponse,
    Hotspot[],
    DriftReport | null,
    LeaderboardEntry[]
  ] = await Promise.all([
    safe(api.methodology(), null),
    safe(api.scores({ limit: 2000 }), { total: 0, items: [] }),
    safe(api.hotspots(), [] as Hotspot[]),
    safe(api.drift(), null),
    safe(api.leaderboard({ limit: 8 }), [] as LeaderboardEntry[]),
  ]);

  const scores = scoresResp.items;
  const total = scores.length;
  const critical = scores.filter((s) => s.band === "Critical").length;
  const high = scores.filter((s) => s.band === "High").length;
  const states = new Set(scores.map((s) => s.state)).size;
  const avgRisk = total ? scores.reduce((a, s) => a + s.risk_score, 0) / total : 0;
  const driftBreaches = drift?.breaches?.length ?? 0;

  const years = Array.from(new Set(scores.map((s) => s.year))).sort();
  const yearLabel =
    years.length === 0
      ? "—"
      : years.length === 1
        ? String(years[0])
        : `${years[0]}–${years[years.length - 1]}`;

  // Mini-sparkline data: cumulative distribution of risk scores, used to
  // give each KPI a small visual hint without a separate chart slot.
  const distSpark = Array.from({ length: 10 }, () => 0);
  for (const s of scores) distSpark[Math.min(9, Math.floor(s.risk_score / 10))] += 1;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-0 flex-col overflow-hidden bg-[#F3F2F1] dark:bg-[#1F1F1F]">
      {/* Canvas */}
      <div
        className="flex-1 min-h-0 grid grid-rows-[auto_1fr_1fr] gap-2 p-4"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(96,94,92,0.10) 0.6px, transparent 0.7px)",
          backgroundSize: "16px 16px",
        }}
      >
        {/* KPI row — 4 tiles */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Kpi
            icon={Building2}
            label="Districts scored"
            numericValue={total}
            delta={`${states} states · ${yearLabel}`}
            color="#118DFF"
            sparkValues={distSpark}
            delay={0}
          />
          <Kpi
            icon={AlertOctagon}
            label="Critical risk"
            numericValue={critical}
            delta={`${total ? ((critical / total) * 100).toFixed(0) : 0}% of cohort`}
            deltaTone="bad"
            color="#D64550"
            delay={60}
          />
          <Kpi
            icon={AlertTriangle}
            label="High risk"
            numericValue={high}
            delta={`${total ? ((high / total) * 100).toFixed(0) : 0}% of cohort`}
            deltaTone="warn"
            color="#E66C37"
            delay={120}
          />
          <Kpi
            icon={Gauge}
            label="Avg risk score"
            numericValue={avgRisk}
            decimals={1}
            delta="out of 100"
            color="#D9B300"
            delay={180}
          />
        </div>

        {/* Visual row 1 */}
        <div className="grid min-h-0 grid-cols-1 gap-2 lg:grid-cols-3">
          <Tile title="Risk-score distribution" subtitle="Districts by 10-point bucket" delay={220}>
            <RiskDistributionColumn scores={scores} />
          </Tile>
          <Tile title="Band composition" subtitle="Share of districts by risk band" delay={280}>
            <RiskBandDonut scores={scores} />
          </Tile>
          <Tile title="Flagged by state" subtitle="Critical + High count, top 10 states" delay={340}>
            <StateRiskBarChart scores={scores} />
          </Tile>
        </div>

        {/* Visual row 2 */}
        <div className="grid min-h-0 grid-cols-1 gap-2 lg:grid-cols-3">
          <Tile
            title="Top highest-risk districts"
            subtitle="Latest scoring run"
            delay={400}
            action={
              <Link
                href="/leaderboard"
                className="rounded-sm border border-[#E1DFDD] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#118DFF] transition-all hover:-translate-y-px hover:bg-[#F3F2F1] hover:shadow-sm active:translate-y-0 active:scale-95 dark:border-[#3B3A39] dark:bg-[#252423] dark:hover:bg-[#323130]"
              >
                View all
              </Link>
            }
          >
            <div className="h-full overflow-auto">
              <table className="w-full text-[11px]">
                <thead className="sticky top-0 bg-white dark:bg-[#252423]">
                  <tr className="border-b border-[#E1DFDD] text-[9.5px] uppercase tracking-wider text-[#605E5C] dark:border-[#3B3A39] dark:text-[#A19F9D]">
                    <th className="px-1.5 py-1 text-left font-medium">#</th>
                    <th className="px-1.5 py-1 text-left font-medium">District</th>
                    <th className="px-1.5 py-1 text-right font-medium">Score</th>
                    <th className="px-1.5 py-1 text-left font-medium">Band</th>
                    <th className="px-1.5 py-1 text-left font-medium w-14">Bar</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((e, i) => (
                    <tr
                      key={`${e.district_id}-${e.year}`}
                      className={`border-b border-[#F3F2F1] transition-colors duration-150 hover:bg-[#E6F2FF]/60 dark:border-[#323130] dark:hover:bg-[#0B2A4A]/40 ${
                        i % 2 === 1 ? "bg-[#FAFAFA] dark:bg-[#1F1E1D]" : ""
                      }`}
                      style={{
                        animation: "lw-pbi-fade-in-up 380ms ease-out both",
                        animationDelay: `${500 + i * 45}ms`,
                      }}
                    >
                      <td className="px-1.5 py-1.5 tabular-nums font-medium text-[#605E5C]">
                        {e.rank}
                      </td>
                      <td className="px-1.5 py-1.5 font-medium">
                        <Link
                          href={`/district/${e.district_id}`}
                          className="inline-block transition-transform hover:translate-x-0.5 hover:text-[#118DFF] hover:underline"
                          title={`${e.district}, ${e.state}`}
                        >
                          {e.district.length > 16 ? `${e.district.slice(0, 16)}…` : e.district}
                        </Link>
                      </td>
                      <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">
                        {e.risk_score.toFixed(0)}
                      </td>
                      <td className="px-1.5 py-1.5">
                        <RiskBadge band={e.band} />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <MiniBar value={e.risk_score} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tile>

          <Tile title="Average risk by state" subtitle="Top 10 by mean risk score" delay={460}>
            <StateAverageRiskChart scores={scores} />
          </Tile>

          <Tile
            title="Feature drift"
            subtitle={`KL vs baseline · ${
              driftBreaches === 0 ? "all within threshold" : `${driftBreaches} breaching`
            }`}
            delay={520}
            action={
              <span
                className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[9.5px] font-medium ${
                  driftBreaches
                    ? "bg-[#FBD8DC] text-[#9F1F2B]"
                    : "bg-[#DFF6E4] text-[#0F6E2E]"
                }`}
              >
                <Activity
                  className="h-2.5 w-2.5"
                  style={
                    driftBreaches
                      ? { animation: "lw-pbi-pulse-soft 1.8s ease-in-out infinite" }
                      : undefined
                  }
                />
                {driftBreaches ? "Drift" : "Stable"}
              </span>
            }
          >
            <DriftBarChart drift={drift} />
          </Tile>
        </div>
      </div>
    </div>
  );
}

export default function PowerBiDashboardPage() {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <ReportBody />
    </Suspense>
  );
}

function ReportSkeleton() {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-[#F3F2F1] p-4 dark:bg-[#1F1F1F]">
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-sm" />
        ))}
      </div>
      <div className="mt-2 grid flex-1 grid-cols-3 gap-2">
        <Skeleton className="h-full w-full rounded-sm" />
        <Skeleton className="h-full w-full rounded-sm" />
        <Skeleton className="h-full w-full rounded-sm" />
      </div>
      <div className="mt-2 grid flex-1 grid-cols-3 gap-2">
        <Skeleton className="h-full w-full rounded-sm" />
        <Skeleton className="h-full w-full rounded-sm" />
        <Skeleton className="h-full w-full rounded-sm" />
      </div>
    </div>
  );
}
