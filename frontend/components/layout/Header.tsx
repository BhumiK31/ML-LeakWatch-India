import Link from "next/link";
import { getLocale, getServerDict } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { ThemeToggle } from "./ThemeToggle";
import { LocaleSwitcher } from "./LocaleSwitcher";

export async function Header() {
  const locale = await getLocale();
  const dict = await getServerDict();

  const nav = [
    { href: "/explore", label: t(dict, "nav.explore") },
    { href: "/leaderboard", label: t(dict, "nav.leaderboard") },
    { href: "/compare", label: t(dict, "nav.compare") },
    { href: "/methodology", label: t(dict, "nav.methodology") },
    { href: "/power-bi", label: t(dict, "nav.power_bi"), accent: true as const },
  ];

  return (
    <header
      className="lw-no-print sticky top-0 z-50"
      style={{
        background: "color-mix(in srgb, var(--paper) 88%, transparent)",
        backdropFilter: "blur(14px) saturate(140%)",
        WebkitBackdropFilter: "blur(14px) saturate(140%)",
        borderBottom: "1px solid var(--hair)",
      }}
    >
      <div
        className="lw-wrap flex items-center"
        style={{ height: 72, gap: 48 }}
      >
        {/* Brand */}
        <Link
          href="/"
          className="lw-brand shrink-0 inline-flex items-baseline"
          style={{ color: "var(--ink)", fontSize: 24, gap: 2 }}
        >
          <span className="lw-brand-dot" aria-hidden />
          LeakWatch
        </Link>

        {/* Primary navigation */}
        <nav
          className="hidden md:flex items-center"
          style={{ gap: 32, color: "var(--ink-2)", fontSize: 14 }}
        >
          {nav.map((n) =>
            "accent" in n && n.accent ? (
              <Link
                key={n.href}
                href={n.href}
                className="inline-flex items-center transition-colors hover:[color:var(--ink)]"
                style={{ gap: 8, padding: "6px 0" }}
              >
                <span
                  aria-hidden
                  className="inline-flex items-center justify-center text-[10px] font-bold leading-none"
                  style={{
                    background: "#F2C811",
                    color: "#252423",
                    height: 18,
                    width: 22,
                    borderRadius: 2,
                    letterSpacing: 0,
                  }}
                >
                  BI
                </span>
                {n.label}
              </Link>
            ) : (
              <Link
                key={n.href}
                href={n.href}
                className="transition-colors hover:[color:var(--ink)] hover:[border-bottom-color:var(--ink)]"
                style={{
                  borderBottom: "1px solid transparent",
                  padding: "6px 0",
                }}
              >
                {n.label}
              </Link>
            )
          )}
        </nav>

        {/* Right cluster: tools */}
        <div className="ml-auto flex items-center" style={{ gap: 14 }}>
          <LocaleSwitcher current={locale} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
