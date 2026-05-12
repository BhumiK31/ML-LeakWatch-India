import type { Metadata } from "next";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { CompareForm } from "./CompareForm";
import { CompareChart } from "./CompareChart";
import { HeadToHead } from "./HeadToHead";
import type {
  ComparePayload,
  DistrictDetail,
  DistrictSummary,
} from "@/lib/api-types";

export const metadata: Metadata = {
  title: "Compare districts · LeakWatch",
  description: "Put two districts side by side on funds, households, and leakage risk.",
};

async function loadDistricts(): Promise<DistrictSummary[]> {
  try {
    const first = await api.districts({ per_page: 500 });
    return first.items;
  } catch {
    return [];
  }
}

async function loadDetail(id: string): Promise<DistrictDetail | null> {
  try {
    return await api.district(id);
  } catch (e) {
    if (e instanceof ApiError) return null;
    return null;
  }
}

async function loadCompare(a: string, b: string, scheme: string): Promise<ComparePayload | null> {
  try {
    return await api.compare(a, b, scheme);
  } catch {
    return null;
  }
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const a = typeof sp.a === "string" ? sp.a : undefined;
  const b = typeof sp.b === "string" ? sp.b : undefined;
  const scheme = typeof sp.scheme === "string" ? sp.scheme : "MGNREGA";

  const districts = await loadDistricts();

  let payload: ComparePayload | null = null;
  let detailA: DistrictDetail | null = null;
  let detailB: DistrictDetail | null = null;

  if (a && b && a !== b) {
    const [c, dA, dB] = await Promise.all([
      loadCompare(a, b, scheme),
      loadDetail(a),
      loadDetail(b),
    ]);
    payload = c;
    detailA = dA;
    detailB = dB;
  }

  const ready = !!(payload && detailA && detailB);

  return (
    <div className="lw-fade-in">
      <section className="lw-wrap" style={{ paddingTop: 40, paddingBottom: 24 }}>
        <div className="lw-dateline">Tool · Side-by-side comparison</div>
        <h1
          className="lw-disp-l"
          style={{ marginTop: 14, maxWidth: 720 }}
        >
          How do two districts stack up?
        </h1>
        <p
          className="lw-lead"
          style={{
            marginTop: 16,
            maxWidth: 640,
            color: "var(--ink-2)",
            lineHeight: 1.55,
          }}
        >
          Pick two districts to put their MGNREGA funds, households worked, and
          leakage-risk scores side by side. We highlight which side leads each
          metric so you can spot patterns at a glance.
        </p>
      </section>

      <section className="lw-wrap" style={{ paddingBottom: 32 }}>
        <CompareForm
          districts={districts}
          initialA={a}
          initialB={b}
          initialScheme={scheme}
        />
      </section>

      {!a && !b && <EmptyState />}

      {a && b && a === b && (
        <section className="lw-wrap" style={{ paddingBottom: 64 }}>
          <div
            className="lw-card-flat"
            style={{
              padding: 24,
              borderLeft: "3px solid var(--rk-mod)",
              background: "var(--surface)",
            }}
          >
            <div className="lw-dateline">Heads up</div>
            <p className="lw-prose-p" style={{ margin: "8px 0 0" }}>
              You picked the same district twice. Use the swap or change one of
              the selections above to see a comparison.
            </p>
          </div>
        </section>
      )}

      {a && b && a !== b && !ready && (
        <section className="lw-wrap" style={{ paddingBottom: 64 }}>
          <div
            className="lw-card-flat"
            style={{
              padding: 24,
              borderLeft: "3px solid var(--rk-high)",
              background: "var(--surface)",
            }}
          >
            <div className="lw-dateline">Couldn&apos;t load</div>
            <p className="lw-prose-p" style={{ margin: "8px 0 0" }}>
              One or both districts didn&apos;t return data for{" "}
              <span className="lw-mono">{scheme}</span>. Try a different scheme
              or pick another district.
            </p>
          </div>
        </section>
      )}

      {ready && payload && detailA && detailB && (
        <>
          <section className="lw-wrap" style={{ paddingTop: 8, paddingBottom: 48 }}>
            <HeadToHead
              detailA={detailA}
              detailB={detailB}
              tsA={payload.left}
              tsB={payload.right}
            />
          </section>

          <section
            className="lw-rule-2"
            style={{ background: "var(--paper-2)" }}
          >
            <div className="lw-wrap" style={{ paddingTop: 48, paddingBottom: 48 }}>
              <div
                className="flex items-baseline justify-between flex-wrap"
                style={{ gap: 12, marginBottom: 24 }}
              >
                <div>
                  <div className="lw-dateline">Trajectory</div>
                  <h2 className="lw-disp-m" style={{ marginTop: 10 }}>
                    Six years of spending, plotted together
                  </h2>
                </div>
                <span className="lw-mono lw-caption" style={{ letterSpacing: "0.04em" }}>
                  Scheme · {scheme}
                </span>
              </div>
              <CompareChart left={payload.left} right={payload.right} />
            </div>
          </section>

          <section className="lw-wrap" style={{ paddingTop: 48, paddingBottom: 96 }}>
            <div className="lw-dateline" style={{ marginBottom: 12 }}>
              Next step
            </div>
            <div
              className="grid items-start max-md:!grid-cols-1"
              style={{ gridTemplateColumns: "1fr 1fr", gap: 24 }}
            >
              <NextStepCard
                title={`Drill into ${titleCase(detailA.name)}`}
                href={`/district/${detailA.id}`}
                blurb="Full district report — yearly tables, SHAP factors, RTI letter draft."
              />
              <NextStepCard
                title={`Drill into ${titleCase(detailB.name)}`}
                href={`/district/${detailB.id}`}
                blurb="Full district report — yearly tables, SHAP factors, RTI letter draft."
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <section className="lw-wrap" style={{ paddingBottom: 96 }}>
      <div
        className="grid items-start max-md:!grid-cols-1"
        style={{ gridTemplateColumns: "1.4fr 1fr", gap: 56, marginTop: 16 }}
      >
        <div>
          <div className="lw-h-section" style={{ marginBottom: 16 }}>
            How comparison works
          </div>
          <ol className="lw-prose-list">
            <li>
              Pick a district in each field above. We search across all{" "}
              <span className="lw-tnum">500+</span> tracked districts.
            </li>
            <li>
              We pull their six-year funds, households-worked, and risk-score
              histories and align them on a shared timeline.
            </li>
            <li>
              The head-to-head card scores each metric and tells you who comes
              out lower-risk overall.
            </li>
            <li>
              From there, click through to either district&apos;s full report
              to read the SHAP factors or draft an RTI.
            </li>
          </ol>
        </div>

        <div
          className="lw-card-flat"
          style={{
            padding: 24,
            background: "var(--surface)",
            borderTop: "3px solid var(--ink)",
          }}
        >
          <div className="lw-cap" style={{ marginBottom: 10 }}>
            What you&apos;ll see
          </div>
          <ul
            className="lw-mono"
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              fontSize: 12,
              lineHeight: 1.9,
              color: "var(--ink-2)",
            }}
          >
            <li>· Risk gauges with band-coloured arcs</li>
            <li>· A head-to-head scoreboard with arrows for the leader</li>
            <li>· An overlay chart with funds / per-household / risk tabs</li>
            <li>· A one-line written verdict</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function NextStepCard({
  title,
  blurb,
  href,
}: {
  title: string;
  blurb: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="lw-card transition-colors block"
      style={{
        padding: 24,
        textDecoration: "none",
        color: "inherit",
        background: "var(--surface)",
      }}
    >
      <div className="lw-h-section" style={{ marginBottom: 10 }}>
        {title}
      </div>
      <p
        className="lw-prose-p"
        style={{ margin: 0, color: "var(--ink-2)", lineHeight: 1.55, fontSize: 14 }}
      >
        {blurb}
      </p>
      <div
        className="lw-mono"
        style={{
          marginTop: 18,
          fontSize: 11,
          letterSpacing: "0.06em",
          color: "var(--ink)",
        }}
      >
        Open report →
      </div>
    </Link>
  );
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}
