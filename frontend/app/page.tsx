import Link from "next/link";
import { Suspense } from "react";
import { api, ApiError } from "@/lib/api";
import { getServerDict, getLocale } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { IndiaMapClient } from "@/components/map/IndiaMapClient";
import { RiskBadge } from "@/components/district/RiskBadge";
import { DistrictSelector } from "@/components/district/DistrictSelector";

async function safeScores() {
  try {
    return await api.scores({ limit: 500 });
  } catch (e) {
    if (e instanceof ApiError) return { total: 0, items: [] };
    return { total: 0, items: [] };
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

async function HeroMap() {
  const scores = await safeScores();
  return (
    <div
      className="lw-card-flat lw-hero-map"
      style={{ padding: 28, position: "relative", background: "var(--surface)" }}
    >
      <div style={{ marginBottom: 20 }}>
        <div className="lw-serif-b" style={{ fontSize: 18, letterSpacing: "-0.01em" }}>
          District risk scores
        </div>
        <div className="lw-caption" style={{ marginTop: 5 }}>
          Hover a district for its band · click for the drill-down.
        </div>
      </div>
      <IndiaMapClient scores={scores.items} height="460px" />
      <div
        className="lw-rule flex flex-wrap items-center justify-between"
        style={{ marginTop: 18, paddingTop: 14, gap: 12 }}
      >
        <div className="lw-cap">
          <span style={{ color: "var(--ink-2)" }}>SOURCE</span> · nrega.nic.in MIS · model v0.4.2-mgnrega
        </div>
        <div className="lw-cap" style={{ color: "var(--ink-3)" }}>
          dot intensity scales with risk
        </div>
      </div>
    </div>
  );
}

async function TopFiveSuspicious() {
  const scores = await safeScores();
  const byDistrict = new Map<number, (typeof scores.items)[number]>();
  for (const s of scores.items) {
    const prev = byDistrict.get(s.district_id);
    if (!prev || s.year > prev.year || (s.year === prev.year && s.risk_score > prev.risk_score)) {
      byDistrict.set(s.district_id, s);
    }
  }
  const top = [...byDistrict.values()]
    .sort((a, b) => b.risk_score - a.risk_score)
    .slice(0, 5);
  if (!top.length) {
    return (
      <div
        className="lw-card-flat"
        style={{ padding: 64, textAlign: "center", color: "var(--ink-3)" }}
      >
        No scored districts yet — run the ML pipeline to populate data.
      </div>
    );
  }

  return (
    <ol
      className="lw-top5-grid m-0 list-none p-0 grid"
      style={{ borderTop: "1px solid var(--hair)" }}
    >
      {top.map((d, i) => (
        <li key={d.district_id} className="lw-top5-cell">
          <Link
            href={`/district/${d.district_id}`}
            className="lw-top5-card block"
            style={{ padding: "32px 28px", minHeight: 256 }}
          >
            <div
              className="flex items-center justify-between"
              style={{ marginBottom: 22 }}
            >
              <div className="lw-cap">
                RANK · {String(i + 1).padStart(2, "0")}
              </div>
              <span className="lw-top5-arrow" aria-hidden>
                →
              </span>
            </div>
            <div
              className="lw-serif-b"
              style={{ fontSize: 24, lineHeight: 1.15, letterSpacing: "-0.01em" }}
            >
              {d.district}
            </div>
            <div
              className="lw-caption"
              style={{ marginTop: 6, fontSize: 13 }}
            >
              {d.state}
            </div>
            <div
              className="lw-rule flex items-baseline justify-between"
              style={{ marginTop: 22, paddingTop: 16 }}
            >
              <div
                className="lw-serif-b lw-tnum"
                style={{
                  fontSize: 38,
                  lineHeight: 1,
                  letterSpacing: "-0.02em",
                  color: bandColor(d.band),
                }}
              >
                {d.risk_score.toFixed(0)}
              </div>
              <div
                className="lw-mono lw-tnum"
                style={{ fontSize: 11, color: "var(--ink-3)" }}
              >
                FY {d.year}
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <RiskBadge band={d.band} />
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}

async function DistrictLookup() {
  const scores = await safeScores();
  const seen = new Set<number>();
  const options: Array<{ district_id: number; district: string; state: string }> = [];
  for (const s of scores.items) {
    if (seen.has(s.district_id)) continue;
    seen.add(s.district_id);
    options.push({ district_id: s.district_id, district: s.district, state: s.state });
  }
  options.sort((a, b) => a.district.localeCompare(b.district));
  return <DistrictSelector options={options} />;
}

const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Detect",
    body:
      "An ensemble of three unsupervised models scans every district under MGNREGA across ten financial years and assigns a 0–100 risk score.",
  },
  {
    n: "02",
    title: "Explain",
    body:
      "Each flag carries a one-sentence reason in plain English and Hindi, plus a SHAP breakdown of the eight features that pushed it up.",
  },
  {
    n: "03",
    title: "Act",
    body:
      "Generate a draft RTI letter targeted at the right official, export a story brief for editors, or hand a CSV to your auditor.",
  },
];

const FEATURED_STATS = [
  { label: "Districts scored", value: "707", note: "across India" },
  { label: "Score rows", value: "6,363", note: "ten financial years" },
  { label: "Risk bands", value: "4", note: "Low → Critical" },
];

export default async function LandingPage() {
  const dict = await getServerDict();
  const locale = await getLocale();
  const headline = t(dict, "landing.headline");
  const headlineParts = splitHeadline(headline);

  return (
    <div className="lw-fade-in">
      {/* HERO */}
      <section
        className="lw-wrap"
        style={{ paddingTop: 96, paddingBottom: 88 }}
      >
        <div
          className="lw-hero-grid grid items-center"
          style={{ gridTemplateColumns: "1.05fr 1fr", gap: 80 }}
        >
          <div className="max-lg:!col-span-2">
            <div
              className="flex items-center"
              style={{ gap: 10, marginBottom: 28 }}
            >
              <span className="lw-live-dot" aria-hidden />
              <span className="lw-cap">
                {locale === "hi"
                  ? "लाइव · 707 ज़िले · 6,363 स्कोर"
                  : "Live · 707 districts · 6,363 score-rows"}
              </span>
            </div>
            <h1 className="lw-disp-xl" style={{ marginBottom: 0 }}>
              {headlineParts.head}
              {headlineParts.tail && (
                <>
                  <br />
                  <span className={locale === "en" ? "lw-marker" : ""}>
                    {headlineParts.tail}
                  </span>
                </>
              )}
            </h1>
            <p className="lw-lead" style={{ marginTop: 36, maxWidth: 560 }}>
              {t(dict, "landing.sub")}
            </p>
            <div
              className="flex flex-wrap"
              style={{ gap: 14, marginTop: 44 }}
            >
              <Link href="/explore" className="lw-btn lw-btn-lg">
                {t(dict, "landing.cta_explore")} →
              </Link>
              <Link
                href="/methodology"
                className="lw-btn lw-btn-ghost lw-btn-lg"
              >
                {t(dict, "landing.cta_method")}
              </Link>
            </div>
            <div style={{ marginTop: 48 }}>
              <div className="lw-eyebrow" style={{ marginBottom: 14 }}>
                {locale === "hi" ? "ज़िला खोजें" : "Look up any district"}
              </div>
              <Suspense fallback={<Skeleton className="h-11 w-full max-w-md" />}>
                <DistrictLookup />
              </Suspense>
            </div>
          </div>

          <div className="max-lg:!col-span-2">
            <Suspense
              fallback={<Skeleton className="w-full" style={{ height: 560 }} />}
            >
              <HeroMap />
            </Suspense>
          </div>
        </div>
      </section>

      {/* STAT STRIP */}
      <section
        style={{
          borderTop: "1px solid var(--ink)",
          borderBottom: "1px solid var(--hair)",
          background: "var(--paper)",
        }}
      >
        <div
          className="lw-wrap"
          style={{ paddingTop: 56, paddingBottom: 56 }}
        >
          <div
            className="lw-stats-grid grid"
            style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 40 }}
          >
            {FEATURED_STATS.map((s, i) => (
              <div
                key={s.label}
                className="lw-stats-cell max-md:!border-l-0 max-md:!pl-0"
                style={{
                  borderLeft: i === 0 ? "none" : "1px solid var(--hair)",
                  paddingLeft: i === 0 ? 0 : 32,
                }}
              >
                <div className="lw-cap" style={{ marginBottom: 14 }}>
                  {s.label}
                </div>
                <div
                  className="lw-serif-b lw-tnum"
                  style={{
                    fontSize: 48,
                    lineHeight: 1,
                    letterSpacing: "-0.025em",
                  }}
                >
                  {s.value}
                </div>
                <div
                  className="lw-caption"
                  style={{ marginTop: 12, color: "var(--ink-3)", fontSize: 13 }}
                >
                  {s.note}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TOP-5 LIST */}
      <section className="lw-section">
        <div className="lw-wrap">
          <div
            className="flex items-end justify-between flex-wrap"
            style={{ marginBottom: 56, gap: 24 }}
          >
            <div style={{ maxWidth: 620 }}>
              <h2
                className="lw-disp-l"
                style={{ marginBottom: 20 }}
              >
                {locale === "hi"
                  ? "जाँच के योग्य ज़िले"
                  : "Districts worth investigating"}
              </h2>
              <p
                className="lw-lead"
                style={{ fontSize: 18, color: "var(--ink-2)" }}
              >
                Ranked by the latest model run. Click any district for the full
                drill-down with SHAP factors, a ten-year trend, and a pre-filled
                RTI draft.
              </p>
            </div>
            <Link href="/leaderboard" className="lw-btn lw-btn-ghost">
              {locale === "hi" ? "सभी देखें" : "View full leaderboard"} →
            </Link>
          </div>

          <Suspense
            fallback={<Skeleton style={{ height: 280, width: "100%" }} />}
          >
            <TopFiveSuspicious />
          </Suspense>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        className="lw-section"
        style={{
          background: "var(--paper-2)",
          borderTop: "1px solid var(--ink)",
        }}
      >
        <div className="lw-wrap">
          <div style={{ maxWidth: 720, marginBottom: 64 }}>
            <h2 className="lw-disp-l">
              {locale === "hi"
                ? "स्कोर, कारण, फिर कार्रवाई।"
                : "A score, a reason, then an action."}
            </h2>
            <p
              className="lw-lead"
              style={{ marginTop: 24, color: "var(--ink-2)" }}
            >
              Three steps, end-to-end, from raw MIS data to a draft you can post
              to the District Magistrate.
            </p>
          </div>

          <div
            className="lw-howit-grid grid"
            style={{
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 0,
              borderTop: "1px solid var(--hair)",
            }}
          >
            {HOW_IT_WORKS.map((s, i) => (
              <div
                key={s.n}
                className="lw-howit-card max-md:!border-r-0"
                style={{
                  padding: "44px 36px",
                  borderRight:
                    i < HOW_IT_WORKS.length - 1
                      ? "1px solid var(--hair)"
                      : undefined,
                  borderBottom: "1px solid var(--hair)",
                  background: "var(--surface)",
                }}
              >
                <div className="lw-num-step">{s.n}</div>
                <h3
                  className="lw-serif-b"
                  style={{ fontSize: 26, marginTop: 24, marginBottom: 14 }}
                >
                  {s.title}
                </h3>
                <p
                  style={{
                    color: "var(--ink-2)",
                    fontSize: 15,
                    lineHeight: 1.65,
                    margin: 0,
                  }}
                >
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section
        style={{
          borderTop: "1px solid var(--ink)",
          background: "var(--paper)",
        }}
      >
        <div
          className="lw-wrap"
          style={{ paddingTop: 80, paddingBottom: 96 }}
        >
          <div
            className="lw-cta-grid grid items-end"
            style={{ gridTemplateColumns: "1.4fr 1fr", gap: 56 }}
          >
            <div>
              <div className="lw-eyebrow" style={{ marginBottom: 18 }}>
                {locale === "hi" ? "अगला कदम" : "Where to next"}
              </div>
              <h2
                className="lw-disp-l"
                style={{ marginBottom: 18, maxWidth: 720 }}
              >
                {locale === "hi"
                  ? "सबसे संदिग्ध ज़िले से शुरुआत करें।"
                  : "Start with the worst-case district."}
              </h2>
              <p
                className="lw-lead"
                style={{ color: "var(--ink-2)", maxWidth: 600 }}
              >
                {locale === "hi"
                  ? "लीडरबोर्ड खोलें, एक संकेत चुनें, SHAP कारकों से गुज़रें — लगभग तीन मिनट लगते हैं।"
                  : "Open the leaderboard, pick a flag, walk through the SHAP factors. About three minutes."}
              </p>
            </div>
            <div
              className="flex flex-wrap"
              style={{ gap: 12, justifyContent: "flex-end" }}
            >
              <Link href="/leaderboard" className="lw-btn lw-btn-lg">
                {locale === "hi" ? "लीडरबोर्ड खोलें" : "Open leaderboard"} →
              </Link>
              <Link
                href="/explore"
                className="lw-btn lw-btn-ghost lw-btn-lg"
              >
                {locale === "hi" ? "मानचित्र खोजें" : "Explore on map"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function splitHeadline(headline: string): { head: string; tail: string | null } {
  const punct = headline.match(/^(.+?[.,!?])\s+(.+)$/);
  if (punct) return { head: punct[1], tail: punct[2] };
  const thatMatch = headline.match(/^(.+?\b)(that\b.+)$/i);
  if (thatMatch) return { head: thatMatch[1].trim(), tail: thatMatch[2].trim() };
  const words = headline.split(" ");
  if (words.length < 6) return { head: headline, tail: null };
  const half = Math.ceil(words.length / 2);
  return { head: words.slice(0, half).join(" "), tail: words.slice(half).join(" ") };
}
