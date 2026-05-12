import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "LeakWatch is a civic-tech project that scores Indian welfare schemes for leakage risk.",
};

export default function AboutPage() {
  return (
    <article className="container mx-auto px-4 py-10 max-w-3xl prose prose-slate dark:prose-invert">
      <h1 className="text-3xl font-bold">About LeakWatch</h1>

      <p>
        LeakWatch is an open civic-tech project that scores Indian welfare schemes
        for leakage risk — the gap between money budgeted and money that reaches
        beneficiaries. We start with MGNREGA and expand scheme by scheme.
      </p>

      <h2 className="text-xl font-semibold mt-8">Who it&apos;s for</h2>
      <ul>
        <li><strong>Journalists</strong> — drill into any district, export a PDF brief, share.</li>
        <li><strong>RTI activists</strong> — generate draft letters targeting the right officials.</li>
        <li><strong>Auditors and researchers</strong> — bulk score their own data and reproduce every number.</li>
      </ul>

      <h2 className="text-xl font-semibold mt-8">How it&apos;s built</h2>
      <p>
        A Python ML pipeline trains ensemble anomaly models, a FastAPI backend
        serves scores, and this Next.js frontend renders the maps, drill-downs and
        exports. Everything is open source.
      </p>

      <h2 className="text-xl font-semibold mt-8">Data sources</h2>
      <ul>
        <li>MGNREGA public dashboards and dump files</li>
        <li>Census 2011 population data</li>
        <li>NFHS, public finance and rainfall layers for context</li>
      </ul>

      <h2 className="text-xl font-semibold mt-8">Contact</h2>
      <p>
        Open an issue on the GitHub repo, or reach out via the{" "}
        <a href="/methodology">methodology page</a> for specifics on how a score
        was computed.
      </p>
    </article>
  );
}
