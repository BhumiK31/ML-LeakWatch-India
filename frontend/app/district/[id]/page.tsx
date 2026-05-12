import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { cleanupReason } from "@/lib/reason";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RiskBadge } from "@/components/district/RiskBadge";
import { ExportButton } from "@/components/district/ExportButton";
import { StoryBriefButton } from "@/components/district/StoryBriefButton";
import { BenchmarkCard } from "@/components/district/BenchmarkCard";
import { MultiSchemeView } from "@/components/district/MultiSchemeView";
import { FlagReasonCard } from "@/components/district/FlagReasonCard";
import { StateContextCard } from "@/components/district/StateContextCard";
import { RiskGauge } from "@/components/charts/RiskGauge";
import { TimeSeriesChart } from "@/components/charts/TimeSeriesChart";
import { FundAllocationChart } from "@/components/charts/FundAllocationChart";
import { FundGrowthChart } from "@/components/charts/FundGrowthChart";
import { PerHouseholdChart } from "@/components/charts/PerHouseholdChart";
import { FactorBars } from "@/components/charts/FactorBars";
import type { DistrictDetail, MultiSchemeOut, TimeseriesResponse, Benchmark } from "@/lib/api-types";

async function fetchDistrict(id: string): Promise<DistrictDetail | null> {
  try {
    return await api.district(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    return null;
  }
}

async function fetchTimeseries(id: string, scheme = "MGNREGA"): Promise<TimeseriesResponse | null> {
  try {
    return await api.timeseries(id, scheme);
  } catch {
    return null;
  }
}

async function fetchMultiScheme(id: string): Promise<MultiSchemeOut | null> {
  try {
    return await api.multiScheme(id);
  } catch {
    return null;
  }
}

async function fetchBenchmarks(id: string): Promise<Benchmark[]> {
  try {
    return await api.benchmarks(id);
  } catch {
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

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

function fmtINR(n: number): string {
  if (!isFinite(n) || n === 0) return "—";
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const d = await fetchDistrict(id);
  if (!d) return { title: "District" };
  const score = d.latest_score?.risk_score.toFixed(0) ?? "—";
  const desc = d.latest_score?.reason
    ? cleanupReason(d.latest_score.reason)
    : `${titleCase(d.name)} leakage risk report`;
  return {
    title: `${titleCase(d.name)}, ${titleCase(d.state)} — Risk ${score}`,
    description: desc,
    openGraph: {
      title: `${titleCase(d.name)} risk ${score}/100`,
      description: desc,
      images: [`/district/${id}/opengraph-image`],
    },
  };
}

async function DistrictBody({ id }: { id: string }) {
  const [d, ts, multi, benchmarks] = await Promise.all([
    fetchDistrict(id),
    fetchTimeseries(id),
    fetchMultiScheme(id),
    fetchBenchmarks(id),
  ]);
  if (!d) notFound();
  const latest = d.latest_score;
  const showMulti = !!multi && multi.series.length >= 2;
  const color = bandColor(latest?.band);

  // National rank from benchmark statement
  const rankStatement = benchmarks.find((b) => b.label.toLowerCase().includes("risk score"));
  const rankMatch = rankStatement?.statement.match(/#(\d+)\s+of\s+(\d+)/i);
  const nationalRank = rankMatch ? parseInt(rankMatch[1], 10) : null;
  const nationalTotal = rankMatch ? parseInt(rankMatch[2], 10) : null;
  const percentileMatch = rankStatement?.statement.match(/top\s+(\d+)%/i);
  const percentile = percentileMatch ? parseInt(percentileMatch[1], 10) : null;

  // Latest year metrics
  const latestPoint = ts && ts.points.length ? ts.points[ts.points.length - 1] : null;
  const firstPoint = ts && ts.points.length ? ts.points[0] : null;
  const fundsLatest = latestPoint?.funds ?? null;
  const hhLatest = latestPoint?.households_worked ?? null;
  const perHh =
    fundsLatest && hhLatest && hhLatest > 0
      ? (fundsLatest * 100000) / hhLatest
      : null;
  const cumGrowth =
    ts && ts.points.length > 1 && firstPoint && firstPoint.funds && firstPoint.funds > 0
      ? (((latestPoint?.funds ?? 0) - firstPoint.funds) / firstPoint.funds) * 100
      : null;
  const yearsCovered = ts && ts.points.length ? ts.points.length : 0;

  return (
    <div className="lw-fade-in">
      {/* Crumb */}
      <div className="lw-wrap" style={{ paddingTop: 28 }}>
        <div className="lw-mono lw-caption flex flex-wrap items-center" style={{ gap: 10, fontSize: 11, letterSpacing: "0.04em" }}>
          <Link href="/" className="hover:underline">LeakWatch</Link>
          <span style={{ color: "var(--ink-4)" }}>›</span>
          <Link href="/leaderboard" className="hover:underline">Leaderboard</Link>
          <span style={{ color: "var(--ink-4)" }}>›</span>
          <span>{titleCase(d.state)}</span>
          <span style={{ color: "var(--ink-4)" }}>›</span>
          <span style={{ color: "var(--ink)" }}>{titleCase(d.name)}</span>
        </div>
      </div>

      {/* Headline block */}
      <section className="lw-wrap" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <div className="lw-dateline">
          MGNREGA · FY {latest?.year ?? "—"} · District drill-down
        </div>
        <div
          className="grid items-start max-md:!grid-cols-1"
          style={{ gridTemplateColumns: "1.6fr 1fr", gap: 56, marginTop: 18 }}
        >
          <div>
            <h1 className="lw-disp-xl" style={{ marginBottom: 14 }}>
              {titleCase(d.name)}
            </h1>
            <div
              className="lw-caption"
              style={{ fontSize: 16, color: "var(--ink-3)", lineHeight: 1.5, marginBottom: 28 }}
            >
              {titleCase(d.state)}
              {d.population
                ? ` · ${d.population.toLocaleString("en-IN")} population`
                : ""}
              {" · panchayat-level data"}
            </div>

            {/* Rank pills */}
            <div className="flex flex-wrap" style={{ gap: 24, marginBottom: 36 }}>
              {nationalRank !== null && nationalTotal !== null && (
                <div>
                  <div className="lw-cap" style={{ marginBottom: 6 }}>National rank</div>
                  <div
                    className="lw-serif-b lw-tnum"
                    style={{
                      fontSize: 32,
                      lineHeight: 1,
                      letterSpacing: "-0.015em",
                      color,
                    }}
                  >
                    #{nationalRank}
                    <span
                      className="lw-mono lw-tnum"
                      style={{ fontSize: 16, color: "var(--ink-3)", marginLeft: 6 }}
                    >
                      /{nationalTotal}
                    </span>
                  </div>
                  {percentile !== null && (
                    <div className="lw-caption" style={{ marginTop: 4 }}>
                      Top <span className="lw-tnum">{percentile}%</span> nationally
                    </div>
                  )}
                </div>
              )}
              {fundsLatest !== null && (
                <div>
                  <div className="lw-cap" style={{ marginBottom: 6 }}>Funds {latestPoint?.year}</div>
                  <div
                    className="lw-serif-b lw-tnum"
                    style={{ fontSize: 32, lineHeight: 1, letterSpacing: "-0.015em" }}
                  >
                    {fundsLatest >= 100
                      ? `₹${(fundsLatest / 100).toFixed(1)}Cr`
                      : `₹${fundsLatest.toFixed(0)}L`}
                  </div>
                  {cumGrowth !== null && (
                    <div
                      className="lw-mono lw-tnum lw-caption"
                      style={{
                        marginTop: 4,
                        color: cumGrowth > 200 ? "var(--rk-crit)" : "var(--ink-3)",
                      }}
                    >
                      {cumGrowth > 0 ? "+" : ""}
                      {cumGrowth.toFixed(0)}% since {firstPoint?.year}
                    </div>
                  )}
                </div>
              )}
              {perHh !== null && (
                <div>
                  <div className="lw-cap" style={{ marginBottom: 6 }}>Per household</div>
                  <div
                    className="lw-serif-b lw-tnum"
                    style={{ fontSize: 32, lineHeight: 1, letterSpacing: "-0.015em" }}
                  >
                    {fmtINR(perHh)}
                  </div>
                  <div className="lw-caption" style={{ marginTop: 4 }}>
                    across <span className="lw-tnum">{hhLatest?.toLocaleString("en-IN")}</span> households
                  </div>
                </div>
              )}
            </div>

            {/* Flag reason */}
            <FlagReasonCard score={latest} />
          </div>

          {/* Gauge column */}
          <div
            style={{ borderLeft: "1px solid var(--ink)", paddingLeft: 36 }}
            className="max-md:!border-l-0 max-md:!pl-0 max-md:!border-t max-md:!pt-9"
          >
            <div className="lw-dateline" style={{ marginBottom: 18 }}>Risk score</div>
            <div className="flex justify-center" style={{ marginBottom: 8 }}>
              {latest ? (
                <RiskGauge score={latest.risk_score} band={latest.band} />
              ) : (
                <div className="lw-caption" style={{ padding: "32px 0" }}>No score yet.</div>
              )}
            </div>

            <div
              className="lw-rule grid grid-cols-2"
              style={{ marginTop: 18, paddingTop: 16, gap: 16 }}
            >
              <div>
                <div className="lw-cap" style={{ marginBottom: 4 }}>Band</div>
                <RiskBadge band={latest?.band} />
              </div>
              <div>
                <div className="lw-cap" style={{ marginBottom: 4 }}>Years scored</div>
                <div className="lw-mono lw-tnum" style={{ fontSize: 18, fontWeight: 600 }}>
                  {d.history.length}
                </div>
              </div>
              <div>
                <div className="lw-cap" style={{ marginBottom: 4 }}>Years tracked</div>
                <div className="lw-mono lw-tnum" style={{ fontSize: 18, fontWeight: 600 }}>
                  {yearsCovered}
                </div>
              </div>
              <div>
                <div className="lw-cap" style={{ marginBottom: 4 }}>Model</div>
                <div className="lw-mono" style={{ fontSize: 12, marginTop: 2 }}>
                  {latest?.model_version ?? "—"}
                </div>
              </div>
            </div>

            {/* Compact factor bars in sidebar */}
            {latest && latest.top_factors.length > 0 && (
              <div style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid var(--hair)" }}>
                <div className="lw-cap" style={{ marginBottom: 14 }}>Top factors</div>
                <FactorBars factors={latest.top_factors} color={color} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sticky action bar */}
      <div className="lw-action-bar lw-no-print">
        <div className="lw-wrap flex items-center gap-2 w-full flex-wrap">
          <ExportButton districtId={d.id} districtName={d.name} />
          <Link href={`/district/${d.id}/rti`} className="lw-btn lw-btn-sm lw-btn-ghost">
            <span className="lw-mono" style={{ fontSize: 11 }}>✎</span>
            File an RTI
          </Link>
          <StoryBriefButton districtId={d.id} />
          <div className="ml-auto flex gap-3.5 items-center">
            {latest && <RiskBadge band={latest.band} />}
            <span className="lw-mono lw-caption">
              district_id · <span className="lw-tnum">{String(d.id).padStart(5, "0")}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main analysis grid */}
      <section className="lw-wrap" style={{ paddingTop: 56, paddingBottom: 64 }}>
        <div className="grid max-lg:!grid-cols-1" style={{ gridTemplateColumns: "2fr 1fr", gap: 48 }}>
          {/* LEFT: visualizations & tabs */}
          <div>
            <div className="flex items-baseline justify-between" style={{ marginBottom: 24 }}>
              <div>
                <div className="lw-dateline">Fund trajectory</div>
                <h2 className="lw-disp-m" style={{ marginTop: 10 }}>
                  Six years of spending, scored
                </h2>
              </div>
            </div>

            {/* Fund growth chart prominent */}
            {ts && (
              <div
                style={{
                  border: "1px solid var(--hair)",
                  padding: 28,
                  marginBottom: 32,
                  background: "var(--surface)",
                }}
              >
                <div
                  className="flex items-baseline justify-between flex-wrap"
                  style={{ gap: 8, marginBottom: 18 }}
                >
                  <div>
                    <div className="lw-cap">Annual allocation</div>
                    <div className="lw-h-section" style={{ marginTop: 6, border: 0, padding: 0 }}>
                      Funds released, coloured by risk band
                    </div>
                  </div>
                  <div className="lw-mono lw-caption" style={{ letterSpacing: "0.04em" }}>
                    Source · MGNREGA dashboard
                  </div>
                </div>
                <FundGrowthChart points={ts.points} />
              </div>
            )}

            <Tabs defaultValue="trend">
              <TabsList
                style={{
                  background: "transparent",
                  borderBottom: "1px solid var(--hair)",
                  borderRadius: 0,
                  padding: 0,
                  height: "auto",
                  gap: 0,
                }}
              >
                <TabsTrigger value="trend" className="lw-tab-trigger">Trend</TabsTrigger>
                <TabsTrigger value="perhh" className="lw-tab-trigger">Per-household</TabsTrigger>
                <TabsTrigger value="factors" className="lw-tab-trigger">SHAP factors</TabsTrigger>
                <TabsTrigger value="years" className="lw-tab-trigger">By year</TabsTrigger>
                {showMulti && (
                  <TabsTrigger value="all-schemes" className="lw-tab-trigger">All schemes</TabsTrigger>
                )}
                <TabsTrigger value="context" className="lw-tab-trigger">Context</TabsTrigger>
              </TabsList>

              <TabsContent value="trend" className="pt-7">
                <div className="lw-h-section" style={{ marginBottom: 16 }}>
                  Funds · households · risk score
                </div>
                {ts ? (
                  <TimeSeriesChart points={ts.points} />
                ) : (
                  <div className="lw-caption">No time series available.</div>
                )}
                <div className="lw-caption" style={{ marginTop: 14 }}>
                  <span className="lw-mono">FIG. 1</span> · funds in lakh of rupees, households in count,
                  risk score on right axis (0–100).
                </div>
              </TabsContent>

              <TabsContent value="perhh" className="pt-7">
                <div className="lw-h-section" style={{ marginBottom: 16 }}>
                  Per-household spend — efficiency lens
                </div>
                {ts ? (
                  <PerHouseholdChart points={ts.points} />
                ) : (
                  <div className="lw-caption">No data available.</div>
                )}
                <div className="lw-caption" style={{ marginTop: 14, lineHeight: 1.5 }}>
                  Per-household spend = total funds ÷ households worked. When this number
                  grows much faster than scheme-wide wages would justify, it&apos;s a classic
                  leak signature (funds flowing without commensurate work).
                </div>
              </TabsContent>

              <TabsContent value="factors" className="pt-7">
                <div className="lw-h-section" style={{ marginBottom: 14 }}>
                  SHAP feature contributions
                </div>
                {latest && latest.top_factors.length ? (
                  <>
                    <FactorBars factors={latest.top_factors} color={color} />
                    <div className="lw-caption" style={{ marginTop: 14, lineHeight: 1.5 }}>
                      Positive bars = features pushing the flag <em>up</em>. Negative bars
                      = features pulling it <em>down</em>. Values are in standard
                      deviations from the cohort mean.
                    </div>
                  </>
                ) : (
                  <div className="lw-caption">
                    No SHAP factors recorded — district scored within expected bands.
                  </div>
                )}
              </TabsContent>

              <TabsContent value="years" className="pt-7">
                <div className="lw-h-section" style={{ marginBottom: 14 }}>
                  Score history
                </div>
                {d.history.length ? (
                  <table className="lw-tbl">
                    <thead>
                      <tr>
                        <th>Year</th>
                        <th className="num">Score</th>
                        <th>Band</th>
                        <th>Model</th>
                        <th>Computed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...d.history].reverse().map((h) => (
                        <tr key={h.year}>
                          <td className="lw-mono lw-tnum">{h.year}</td>
                          <td
                            className="num lw-mono lw-tnum"
                            style={{ fontWeight: 600, color: bandColor(h.band) }}
                          >
                            {h.risk_score.toFixed(0)}
                          </td>
                          <td><RiskBadge band={h.band} /></td>
                          <td className="lw-mono lw-caption">{h.model_version}</td>
                          <td className="lw-mono lw-caption">
                            {h.computed_at
                              ? new Date(h.computed_at).toISOString().slice(0, 10)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="lw-caption">No historic scores.</div>
                )}
                {ts && ts.points.length > 1 && (
                  <>
                    <div className="lw-h-section" style={{ marginTop: 32, marginBottom: 14 }}>
                      Underlying yearly figures
                    </div>
                    <table className="lw-tbl">
                      <thead>
                        <tr>
                          <th>Year</th>
                          <th className="num">Funds</th>
                          <th className="num">Households</th>
                          <th className="num">Per-household</th>
                          <th>Band</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...ts.points].reverse().map((p) => {
                          const ph =
                            p.funds && p.households_worked && p.households_worked > 0
                              ? (p.funds * 100000) / p.households_worked
                              : null;
                          return (
                            <tr key={p.year}>
                              <td className="lw-mono lw-tnum">{p.year}</td>
                              <td className="num lw-mono lw-tnum">
                                {p.funds
                                  ? p.funds >= 100
                                    ? `₹${(p.funds / 100).toFixed(2)}Cr`
                                    : `₹${p.funds.toFixed(1)}L`
                                  : "—"}
                              </td>
                              <td className="num lw-mono lw-tnum">
                                {p.households_worked?.toLocaleString("en-IN") ?? "—"}
                              </td>
                              <td className="num lw-mono lw-tnum">
                                {ph !== null ? fmtINR(ph) : "—"}
                              </td>
                              <td>
                                {p.band ? <RiskBadge band={p.band} /> : (
                                  <span className="lw-caption">— not scored</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </>
                )}
              </TabsContent>

              {showMulti && (
                <TabsContent value="all-schemes" className="pt-7">
                  <MultiSchemeView districtId={d.id} />
                </TabsContent>
              )}

              <TabsContent value="context" className="pt-7">
                <div className="grid gap-6 lg:grid-cols-2">
                  <BenchmarkCard districtId={d.id} />
                </div>
                <div style={{ marginTop: 24 }}>
                  <div className="lw-h-section" style={{ marginBottom: 16 }}>
                    Allocation, coloured by band
                  </div>
                  {ts ? (
                    <FundAllocationChart points={ts.points} />
                  ) : (
                    <div className="lw-caption">No fund data available.</div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* RIGHT: state context + per-household + benchmark sidebar */}
          <aside className="grid content-start" style={{ gap: 28 }}>
            <Suspense
              fallback={
                <div className="lw-card">
                  <Skeleton className="h-48 w-full" />
                </div>
              }
            >
              <StateContextCard districtId={d.id} state={d.state} />
            </Suspense>

            {ts && (
              <div className="lw-card">
                <div className="lw-h-section" style={{ marginBottom: 18 }}>
                  Per-household efficiency
                </div>
                <PerHouseholdChart points={ts.points} />
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* How to read this page */}
      <section
        className="lw-rule-2"
        style={{ background: "var(--paper-2)" }}
      >
        <div className="lw-wrap" style={{ paddingTop: 56, paddingBottom: 56 }}>
          <div className="lw-dateline" style={{ marginBottom: 18 }}>
            How to read this page
          </div>
          <div
            className="grid max-md:!grid-cols-1"
            style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 36 }}
          >
            <div>
              <div className="lw-h-section" style={{ marginBottom: 12 }}>
                What is σ?
              </div>
              <p className="lw-prose-p" style={{ margin: 0 }}>
                σ is the Greek letter <em>sigma</em>, which in statistics means{" "}
                <strong>standard deviation</strong> — a measure of how spread out a
                set of numbers is around the average.
              </p>
              <p className="lw-prose-p" style={{ marginTop: 12, marginBottom: 0 }}>
                Saying a district is{" "}
                <span className="lw-mono">+2σ</span> above the national mean is
                saying it sits two &quot;typical spreads&quot; above the average
                district. As a rule of thumb in everyday data:
              </p>
              <ul
                className="lw-prose-list"
                style={{ marginTop: 16 }}
              >
                <li>
                  <span className="lw-mono">±1σ</span> · ordinary — about 68% of
                  districts fall in this range
                </li>
                <li>
                  <span className="lw-mono">±2σ</span> · uncommon — about 95% of
                  districts are within
                </li>
                <li>
                  <span className="lw-mono">±3σ</span> · rare — only ~0.3% of districts
                  reach this
                </li>
                <li>
                  <span className="lw-mono">±5σ+</span> · extraordinary — for BEED&apos;s
                  +5.9σ, you would expect to see it once in tens of millions of
                  ordinary draws
                </li>
              </ul>
            </div>

            <div>
              <div className="lw-h-section" style={{ marginBottom: 12 }}>
                What is the risk score?
              </div>
              <p className="lw-prose-p" style={{ margin: 0 }}>
                A composite anomaly score, 0–100, fitted on five years of MGNREGA
                spending. It blends an Isolation-Forest score with a Local-Outlier
                Factor and z-score features. The model never sees the &quot;answer&quot; — it
                identifies districts that behave unlike their peers.
              </p>
              <ul
                className="lw-prose-list"
                style={{ marginTop: 16 }}
              >
                <li>
                  <span style={{ color: "var(--rk-low)", fontWeight: 600 }}>
                    Low (0–30)
                  </span>{" "}
                  · behaves like its peers
                </li>
                <li>
                  <span style={{ color: "var(--rk-mod)", fontWeight: 600 }}>
                    Moderate (31–60)
                  </span>{" "}
                  · some signals worth checking
                </li>
                <li>
                  <span style={{ color: "var(--rk-high)", fontWeight: 600 }}>
                    High (61–80)
                  </span>{" "}
                  · multiple features stand out
                </li>
                <li>
                  <span style={{ color: "var(--rk-crit)", fontWeight: 600 }}>
                    Critical (81–100)
                  </span>{" "}
                  · extreme outlier; consider filing an RTI
                </li>
              </ul>
            </div>

            <div>
              <div className="lw-h-section" style={{ marginBottom: 12 }}>
                What this is not
              </div>
              <p className="lw-prose-p" style={{ margin: 0 }}>
                A high score is{" "}
                <strong>a statistical anomaly, not a finding of corruption</strong>.
                Unusual spending may have a legitimate explanation — a drought
                response, a sudden disability census, a one-off infrastructure
                project. The score is a starting point, not a verdict.
              </p>
              <p className="lw-prose-p" style={{ marginTop: 12, marginBottom: 0 }}>
                Use it to ask better questions. File an RTI for the underlying
                muster rolls, the materials register, and the social-audit minutes.
                If the documents reconcile, the flag was a false alarm — that&apos;s a
                successful audit too.
              </p>
              <Link
                href="/methodology"
                className="lw-btn lw-btn-ghost lw-btn-sm"
                style={{ marginTop: 20 }}
              >
                Full methodology →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* RTI call-to-action */}
      <section
        style={{ background: "var(--paper)" }}
      >
        <div className="lw-wrap" style={{ paddingTop: 96, paddingBottom: 96 }}>
          <div className="grid items-center max-md:!grid-cols-1" style={{ gridTemplateColumns: "1fr 1fr", gap: 64 }}>
            <div>
              <div className="lw-dateline">Next step</div>
              <h2 className="lw-disp-l" style={{ marginTop: 12, marginBottom: 24 }}>
                Draft an RTI letter.
              </h2>
              <p className="lw-lead" style={{ marginBottom: 40, color: "var(--ink-2)" }}>
                We pre-fill a draft with this district&apos;s flagged metrics. You edit, print, and post.
              </p>
              <Link href={`/district/${d.id}/rti`} className="lw-btn lw-btn-lg">
                File an RTI →
              </Link>
            </div>
            <div
              className="lw-card"
              style={{
                background: "var(--surface)",
                padding: 40,
                fontFamily: "var(--font-serif)",
                fontSize: 14,
                lineHeight: 1.7,
                color: "var(--ink-2)",
              }}
            >
              <div
                className="lw-mono"
                style={{
                  fontSize: 10,
                  color: "var(--ink-3)",
                  marginBottom: 16,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Form A · Right to Information Act, 2005
              </div>
              <div>
                To,<br />
                <b>The Public Information Officer</b><br />
                Office of the District Magistrate<br />
                <b>{titleCase(d.name)}, {titleCase(d.state)}</b>
              </div>
              <div style={{ marginTop: 14 }}>
                Sub:{" "}
                <i>
                  Request for information regarding MGNREGA wage payments and material
                  expenditure for FY {latest?.year ?? "2023–24"}.
                </i>
              </div>
              <div style={{ marginTop: 14 }}>
                Sir/Madam,<br />
                I, the undersigned, request information under section 6(1) of the Right to
                Information Act, 2005, regarding the implementation of MGNREGA in{" "}
                <b>{titleCase(d.name)} district</b>:
              </div>
              <ol style={{ marginTop: 10, paddingLeft: 18 }}>
                <li>
                  Block-wise breakdown of muster-rolls and corresponding wage payments…
                </li>
                <li>
                  List of works where material expenditure exceeded the 40% statutory ceiling…
                </li>
                <li className="lw-caption">+ pre-filled questions based on flagged factors</li>
              </ol>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default async function DistrictPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div>
      <Suspense fallback={<Skeleton className="w-full h-96" />}>
        <DistrictBody id={id} />
      </Suspense>
    </div>
  );
}
