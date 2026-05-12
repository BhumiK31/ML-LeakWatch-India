import Link from "next/link";

const SOURCES = [
  { label: "nrega.nic.in (MIS)", href: "https://nrega.nic.in/" },
  { label: "data.gov.in", href: "https://data.gov.in/" },
  { label: "Census 2011", href: "https://censusindia.gov.in/" },
  { label: "RBI · Handbook of Statistics", href: "https://www.rbi.org.in/" },
];

const PROJECT_LINKS: { label: string; href: string }[] = [
  { label: "About", href: "/about" },
  { label: "Methodology", href: "/methodology" },
  { label: "API", href: "/developers" },
  { label: "GitHub", href: "https://github.com" },
  { label: "Contact", href: "/about#contact" },
];

export function Footer() {
  return (
    <footer
      className="lw-no-print"
      style={{
        background: "var(--paper-2)",
        borderTop: "1px solid var(--ink)",
        marginTop: 120,
        paddingTop: 80,
        paddingBottom: 48,
        color: "var(--ink-2)",
        fontSize: 14,
      }}
    >
      <div className="lw-wrap">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr 1.2fr",
            gap: 48,
            marginBottom: 64,
          }}
          className="max-md:!grid-cols-1 max-md:!gap-12"
        >
          <div>
            <div
              className="lw-brand"
              style={{ fontSize: 28, marginBottom: 18, color: "var(--ink)" }}
            >
              <span className="lw-brand-dot" aria-hidden />
              LeakWatch
            </div>
            <p
              className="lw-lead"
              style={{ fontSize: 17, maxWidth: 440, lineHeight: 1.5 }}
            >
              Open civic-tech for fund-leakage detection in Indian welfare schemes.
              A score, a reason, then an action.
            </p>
            <div
              className="lw-mono"
              style={{ marginTop: 28, fontSize: 11, color: "var(--ink-3)", letterSpacing: "0.05em" }}
            >
              MIT licence · CC-BY 4.0 data
            </div>
          </div>

          <div>
            <h4 style={footerHeading}>Sources</h4>
            <ul style={footerList}>
              {SOURCES.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                    style={{ color: "var(--ink-2)" }}
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 style={footerHeading}>Project</h4>
            <ul style={footerList}>
              {PROJECT_LINKS.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="hover:underline"
                    style={{ color: "var(--ink-2)" }}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 style={footerHeading}>Legal & citation</h4>
            <p
              style={{
                fontSize: 13,
                color: "var(--ink-3)",
                margin: "0 0 14px",
                lineHeight: 1.6,
              }}
            >
              Cite &quot;LeakWatch — open civic-tech for fund-leakage detection&quot;
              with the model version when republishing scores or figures.
            </p>
            <div
              className="lw-mono"
              style={{ fontSize: 11, color: "var(--ink-3)", letterSpacing: "0.05em" }}
            >
              Last update ·{" "}
              <span className="lw-tnum">
                {new Date().toISOString().slice(0, 10)}
              </span>
            </div>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between"
          style={{
            paddingTop: 24,
            borderTop: "1px solid var(--hair-2)",
            gap: 16,
          }}
        >
          <div
            className="lw-mono"
            style={{ fontSize: 11, color: "var(--ink-3)", letterSpacing: "0.05em" }}
          >
            model · v0.4.2-mgnrega · 707 districts · 6,363 score-rows
          </div>
          <div
            className="lw-mono"
            style={{ fontSize: 11, color: "var(--ink-3)", letterSpacing: "0.05em" }}
          >
            © {new Date().getFullYear()} LeakWatch contributors
          </div>
        </div>
      </div>
    </footer>
  );
}

const footerHeading: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: "var(--ink)",
  marginBottom: 20,
};

const footerList: React.CSSProperties = {
  listStyle: "none",
  padding: 0,
  margin: 0,
  display: "grid",
  gap: 12,
  fontSize: 14,
};
