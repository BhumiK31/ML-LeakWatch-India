import type { Metadata } from "next";
import { api, ApiError } from "@/lib/api";
import { RiskBadge } from "@/components/district/RiskBadge";
import type { DriftReport, MetricsResponse, MethodologyResponse } from "@/lib/api-types";

export const metadata: Metadata = {
  title: "Methodology",
  description: "How LeakWatch risk scores are computed.",
};

async function getMethodology(): Promise<MethodologyResponse | null> {
  try {
    return await api.methodology();
  } catch (e) {
    if (e instanceof ApiError) return null;
    return null;
  }
}

async function getMetrics(): Promise<MetricsResponse | null> {
  try {
    return await api.metrics();
  } catch {
    return null;
  }
}

async function getDrift(): Promise<DriftReport | null> {
  try {
    return await api.drift();
  } catch {
    return null;
  }
}

const SECTIONS = [
  { id: "overview",  n: "01", label: "Overview" },
  { id: "ensemble",  n: "02", label: "The ensemble" },
  { id: "features",  n: "03", label: "Features" },
  { id: "bands",     n: "04", label: "Risk bands" },
  { id: "precision", n: "05", label: "Precision-at-K" },
  { id: "drift",     n: "06", label: "Drift monitoring" },
  { id: "limits",    n: "07", label: "Limits & honesty" },
];

const ENSEMBLE_DESCRIPTIONS: Record<string, string> = {
  iforest: "high-dimensional global outliers",
  isolation_forest: "high-dimensional global outliers",
  gmm: "local distribution mismatches",
  gaussian_mixture: "local distribution mismatches",
  seasonal: "year+month decomposition residuals",
  seasonal_residual: "year+month decomposition residuals",
};

export default async function MethodologyPage() {
  const [m, metrics, drift] = await Promise.all([
    getMethodology(),
    getMetrics(),
    getDrift(),
  ]);

  return (
    <div className="lw-fade-in">
      {/* Hero */}
      <section style={{ borderBottom: "1px solid var(--ink)" }}>
        <div className="lw-wrap" style={{ paddingTop: 80, paddingBottom: 80 }}>
          <div className="grid items-end max-md:!grid-cols-1" style={{ gridTemplateColumns: "1.6fr 1fr", gap: 64 }}>
            <div>
              <div className="lw-dateline">
                Methodology · {m?.model_version ? `v${m.model_version}` : "v0.4.2"}
              </div>
              <h1 className="lw-disp-xl" style={{ marginTop: 18 }}>
                How a risk score is built.
              </h1>
              <p className="lw-lead" style={{ marginTop: 36, maxWidth: 620 }}>
                LeakWatch does not allege corruption. It surfaces districts whose MGNREGA
                indicators sit at a statistically unusual distance from their peers, their
                own history, or the scheme-wide distribution — and explains why, factor by factor.
              </p>
            </div>
            <div className="grid" style={{ gap: 20 }}>
              <Stat label="Districts scored" value="707" />
              <Stat label="Score rows" value="6,363" />
              <Stat label="Model version" value={m?.model_version ?? "v0.4.2-mgnrega"} mono />
              <Stat label="Features" value={m?.feature_columns.length ? String(m.feature_columns.length) : "—"} mono />
            </div>
          </div>
        </div>
      </section>

      {/* TOC + content */}
      <section className="lw-wrap" style={{ paddingTop: 80, paddingBottom: 120 }}>
        <div className="grid max-lg:!grid-cols-1" style={{ gridTemplateColumns: "220px 1fr", gap: 72 }}>
          {/* Sidebar TOC */}
          <nav
            className="self-start sticky max-lg:!static"
            style={{ top: 96 }}
          >
            <div className="lw-eyebrow" style={{ marginBottom: 18 }}>Contents</div>
            <ol
              className="m-0 p-0 list-none grid"
              style={{ fontSize: 14, gap: 14 }}
            >
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="flex items-baseline transition-colors hover:[color:var(--ink)]"
                    style={{ color: "var(--ink-2)", gap: 14 }}
                  >
                    <span
                      className="lw-mono"
                      style={{ fontSize: 11, color: "var(--ink-4)", minWidth: 18 }}
                    >
                      {s.n}
                    </span>
                    <span>{s.label}</span>
                  </a>
                </li>
              ))}
            </ol>
            <div
              className="lw-rule"
              style={{ marginTop: 36, paddingTop: 20, fontSize: 11, color: "var(--ink-3)" }}
            >
              <div className="lw-mono" style={{ letterSpacing: "0.05em" }}>paper.pdf · 24 pp</div>
              <a
                className="lw-mono inline-block"
                style={{
                  color: "var(--ink-2)",
                  borderBottom: "1px solid var(--ink-3)",
                  marginTop: 8,
                  letterSpacing: "0.04em",
                }}
                href="#"
              >
                ↓ Download PDF
              </a>
            </div>
          </nav>

          {/* Body */}
          <article style={{ maxWidth: 720 }}>
            {/* Overview */}
            <section id="overview">
              <SectionMark num="01" label="Overview" />
              <h2 className="lw-disp-l" style={{ marginTop: 14, marginBottom: 18 }}>
                Unsupervised anomaly detection.
              </h2>
              <p className="lw-prose-p">
                LeakWatch does not allege corruption in any district. It says only that
                a district&apos;s metrics sit at a statistically unusual distance from
                its neighbours, its own history, or the scheme-wide distribution.
              </p>
              <p className="lw-prose-p" style={{ marginTop: 16 }}>
                Every score is the weighted output of three unsupervised models. Each
                model operates over a set of features that combine statutory thresholds,
                seasonal expectations, and peer-district comparisons.
              </p>

              <blockquote className="lw-pq" style={{ margin: "32px 0" }}>
                A flag is the start of an investigation, not the end of one.
              </blockquote>
            </section>

            {/* Ensemble */}
            <section id="ensemble" style={{ marginTop: 56 }}>
              <SectionMark num="02" label="The ensemble" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                Three models, one score.
              </h2>
              <p className="lw-prose-p">
                No single model sees everything. Together, three estimators catch global
                outliers, local distribution shifts, and seasonal residuals — combined into
                a calibrated 0–100 score.
              </p>

              <table className="lw-tbl" style={{ marginTop: 24 }}>
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Catches</th>
                    <th className="num">Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {m?.ensemble_weights
                    ? Object.entries(m.ensemble_weights).map(([key, w]) => (
                        <tr key={key}>
                          <td className="lw-mono">{key}</td>
                          <td style={{ color: "var(--ink-2)" }}>
                            {ENSEMBLE_DESCRIPTIONS[key.toLowerCase()] ?? "—"}
                          </td>
                          <td className="num lw-mono lw-tnum">{(w as number).toFixed(2)}</td>
                        </tr>
                      ))
                    : (
                      <>
                        <tr>
                          <td className="lw-mono">IsolationForest</td>
                          <td style={{ color: "var(--ink-2)" }}>high-dimensional global outliers</td>
                          <td className="num lw-mono lw-tnum">0.45</td>
                        </tr>
                        <tr>
                          <td className="lw-mono">GaussianMixture</td>
                          <td style={{ color: "var(--ink-2)" }}>local distribution mismatches</td>
                          <td className="num lw-mono lw-tnum">0.30</td>
                        </tr>
                        <tr>
                          <td className="lw-mono">SeasonalResidual</td>
                          <td style={{ color: "var(--ink-2)" }}>seasonal residuals</td>
                          <td className="num lw-mono lw-tnum">0.25</td>
                        </tr>
                      </>
                    )}
                </tbody>
              </table>
            </section>

            {/* Features */}
            <section id="features" style={{ marginTop: 56 }}>
              <SectionMark num="03" label="Features" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                Each feature is a question.
              </h2>
              <p className="lw-prose-p">
                The features come from MGNREGA&apos;s statutory structure. Each maps to a
                question a journalist or auditor could ask without needing the model.
              </p>

              <div style={{ marginTop: 24, border: "1px solid var(--hair)", borderBottom: 0 }}>
                {(m?.feature_columns ?? []).map((f, i) => (
                  <div
                    key={f}
                    className="grid gap-4 items-baseline"
                    style={{
                      gridTemplateColumns: "240px 1fr",
                      padding: "14px 16px",
                      borderBottom: "1px solid var(--hair)",
                      background: i % 2 === 0 ? "transparent" : "var(--paper)",
                    }}
                  >
                    <div className="lw-mono" style={{ fontSize: 12, color: "var(--ink)", fontWeight: 500 }}>
                      {f}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--ink-2)" }}>
                      {humanizeFeature(f)}
                    </div>
                  </div>
                ))}
                {(!m?.feature_columns?.length) && (
                  <div className="lw-caption" style={{ padding: "16px" }}>
                    Feature list unavailable. Run the ML pipeline to populate this section.
                  </div>
                )}
              </div>
            </section>

            {/* Bands */}
            <section id="bands" style={{ marginTop: 56 }}>
              <SectionMark num="04" label="Risk bands" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                0–100 score, four bands.
              </h2>
              <p className="lw-prose-p">
                The bands are simple cuts on the score. Each gets a colour, a symbol, and a
                clear threshold so colour-blind readers can still read the map.
              </p>

              <div className="grid gap-0" style={{ marginTop: 24 }}>
                {(m?.score_bands ?? [
                  { label: "Low",      min: 0,  copy: "Routine — within expected variation." },
                  { label: "Moderate", min: 35, copy: "Worth a closer look from a beat reporter or auditor." },
                  { label: "High",     min: 55, copy: "Likely worth filing an RTI; multiple factors are flagged." },
                  { label: "Critical", min: 75, copy: "Severe departure from peer baseline — investigate." },
                ]).map((b, i) => {
                  const rec = b as Record<string, unknown>;
                  const band = String(rec.label ?? rec.name ?? "");
                  return (
                    <div
                      key={String(band) + i}
                      className="grid gap-6 items-center"
                      style={{
                        gridTemplateColumns: "120px 80px 1fr",
                        padding: "20px 0",
                        borderBottom: "1px solid var(--hair)",
                        borderTop: i === 0 ? "1px solid var(--ink)" : undefined,
                      }}
                    >
                      <RiskBadge band={band} />
                      <div
                        className="lw-mono lw-tnum"
                        style={{ fontSize: 13, color: bandColor(band), fontWeight: 600 }}
                      >
                        ≥ {String(rec.min ?? "")}
                      </div>
                      <div style={{ fontSize: 14, color: "var(--ink-2)" }}>
                        {String(rec.copy ?? rec.description ?? "—")}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Precision-at-K */}
            <section id="precision" style={{ marginTop: 56 }}>
              <SectionMark num="05" label="Precision-at-K" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                Does the model catch what auditors catch?
              </h2>
              <p className="lw-prose-p">
                We can&apos;t validate directly because no &quot;ground-truth corruption&quot;
                label exists. But we can ask: of the model&apos;s top-K flagged districts,
                how many already have an open CAG audit objection on file?
              </p>

              {metrics?.precision?.length ? (
                <table className="lw-tbl" style={{ marginTop: 24 }}>
                  <thead>
                    <tr>
                      <th>Scheme</th>
                      <th>K</th>
                      <th className="num">Labelled</th>
                      <th className="num">Confirmed</th>
                      <th className="num">Precision@K</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.precision.map((p, i) => (
                      <tr key={i}>
                        <td className="lw-mono">{p.scheme}</td>
                        <td className="lw-mono lw-tnum">top-{p.k}</td>
                        <td className="num lw-mono lw-tnum">{p.labelled}</td>
                        <td className="num lw-mono lw-tnum">{p.confirmed}</td>
                        <td className="num lw-mono lw-tnum" style={{ fontWeight: 600 }}>
                          {p.precision === null ? "—" : (p.precision * 100).toFixed(0) + "%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div
                  className="lw-card-flat"
                  style={{ marginTop: 24, padding: 20, color: "var(--ink-3)", fontSize: 13 }}
                >
                  Precision-at-K data unavailable — outcome labels not yet curated for this scheme.
                </div>
              )}

              <div className="lw-caption" style={{ marginTop: 14 }}>
                <span className="lw-mono">FIG. M1</span> · Computed against ground-truth outcome labels
                (confirmed leaks tagged by editors and trusted partners).
              </div>
            </section>

            {/* Drift */}
            <section id="drift" style={{ marginTop: 56 }}>
              <SectionMark num="06" label="Drift monitoring" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                When the data shifts, we listen.
              </h2>
              <p className="lw-prose-p">
                Every month we monitor symmetric KL-divergence on every feature. Crossing
                the threshold of{" "}
                <span className="lw-mono">{drift?.threshold ?? 1.0}</span> triggers an
                alert and a retrain recommendation.
              </p>

              {drift ? (
                <>
                  <div className="flex items-center justify-between mt-6 mb-3">
                    <div className="lw-mono" style={{ fontSize: 12 }}>
                      {drift.scheme} · v{drift.model_version}
                    </div>
                    <div
                      className={`lw-rb ${drift.breaches.length ? "lw-rb-crit" : "lw-rb-low"}`}
                    >
                      {drift.breaches.length
                        ? `${drift.breaches.length} breach${drift.breaches.length === 1 ? "" : "es"}`
                        : "All within threshold"}
                    </div>
                  </div>
                  <div style={{ border: "1px solid var(--hair)" }}>
                    {Object.entries(drift.kl_per_feature)
                      .sort((a, b) => b[1] - a[1])
                      .map(([feature, kl], i, arr) => {
                        const breach = drift.breaches.includes(feature);
                        return (
                          <div
                            key={feature}
                            className="grid items-center"
                            style={{
                              gridTemplateColumns: "200px 1fr 100px",
                              gap: 16,
                              padding: "12px 16px",
                              borderBottom: i < arr.length - 1 ? "1px solid var(--hair)" : undefined,
                              background: breach ? "var(--rk-crit-bg)" : "transparent",
                            }}
                          >
                            <div className="lw-mono" style={{ fontSize: 12 }}>{feature}</div>
                            <div style={{ position: "relative", height: 8, background: "var(--chip)" }}>
                              <i
                                style={{
                                  display: "block",
                                  width: Math.min(kl / (drift.threshold * 1.5), 1) * 100 + "%",
                                  height: "100%",
                                  background: breach ? "var(--rk-crit)" : "var(--ink-2)",
                                }}
                              />
                              <span
                                style={{
                                  position: "absolute",
                                  left: (drift.threshold / (drift.threshold * 1.5)) * 100 + "%",
                                  top: -4,
                                  bottom: -4,
                                  width: 1,
                                  background: "var(--ink)",
                                }}
                                title={`threshold = ${drift.threshold}`}
                              />
                            </div>
                            <div
                              className="lw-mono lw-tnum"
                              style={{
                                fontSize: 12,
                                textAlign: "right",
                                fontWeight: breach ? 600 : 400,
                                color: breach ? "var(--rk-crit)" : "var(--ink-2)",
                              }}
                            >
                              {kl.toFixed(3)} {breach && "!"}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                  <div className="lw-caption" style={{ marginTop: 12 }}>
                    <span className="lw-mono">FIG. M2</span> ·{" "}
                    {drift.breaches.length
                      ? `${drift.breaches.length} feature${drift.breaches.length === 1 ? "" : "s"} currently breach the threshold. Retrain recommended.`
                      : "All features within threshold."}
                  </div>
                </>
              ) : (
                <div
                  className="lw-card-flat"
                  style={{ marginTop: 24, padding: 20, color: "var(--ink-3)", fontSize: 13 }}
                >
                  Drift report unavailable. Retrain the model to populate the baseline.
                </div>
              )}
            </section>

            {/* Limits */}
            <section id="limits" style={{ marginTop: 56 }}>
              <SectionMark num="07" label="Limits & honesty" />
              <h2 className="lw-disp-m" style={{ marginTop: 14, marginBottom: 14 }}>
                What we don&apos;t know.
              </h2>
              <ul className="lw-prose-list">
                <li>
                  A high score is not evidence of corruption. A district may simply have
                  late MIS reporting, or a genuine ground-level barrier.
                </li>
                <li>
                  Without out-of-scheme data, we cannot fully account for structural causes
                  — migration, weather, regional shocks.
                </li>
                <li>
                  Our drift threshold and ensemble weights are engineering choices —
                  transparent, but not objective.
                </li>
                <li>
                  For confirmation, file an RTI. That is the one tool that can demand a
                  direct answer from the government.
                </li>
              </ul>

              <div className="lw-rule" style={{ marginTop: 36, paddingTop: 24 }}>
                <div className="lw-mono lw-caption">CITATION</div>
                <p
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: 16,
                    lineHeight: 1.5,
                    marginTop: 6,
                  }}
                >
                  LeakWatch contributors.{" "}
                  <i>
                    LeakWatch — open civic-tech for fund-leakage detection in Indian welfare schemes.
                  </i>{" "}
                  {m?.model_version ?? "v0.4.2-mgnrega"}, trained 2024-09-12. https://leakwatch.in
                </p>
              </div>
            </section>
          </article>
        </div>
      </section>
    </div>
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

function humanizeFeature(name: string): string {
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .replace(/Mgnrega/i, "MGNREGA")
    .replace(/Shap/i, "SHAP");
}

function SectionMark({ num, label }: { num: string; label: string }) {
  return (
    <div
      className="flex items-baseline gap-3 pb-2"
      style={{ borderBottom: "1px solid var(--ink)" }}
    >
      <span className="lw-mono" style={{ fontSize: 12, color: "var(--ink-3)" }}>{num} /</span>
      <span className="lw-eyebrow">{label}</span>
    </div>
  );
}

function Stat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ borderTop: "1px solid var(--hair-2)", paddingTop: 8 }}>
      <div className="lw-caption">{label}</div>
      <div
        className={mono ? "lw-mono lw-tnum" : "lw-serif-b lw-tnum"}
        style={{ fontSize: mono ? 16 : 26, marginTop: 2, lineHeight: 1.2 }}
      >
        {value}
      </div>
    </div>
  );
}
