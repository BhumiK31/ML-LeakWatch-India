"use client";

import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";
import type { Locale } from "@/lib/i18n";

export function LocaleSwitcher({ current }: { current: Locale }) {
  const [pending, start] = useTransition();
  const switchTo = (l: Locale) => start(() => setLocale(l));

  return (
    <div
      role="group"
      aria-label="Language"
      className="flex h-7 lw-mono text-[11px]"
      style={{
        border: "1px solid var(--hair-2)",
        opacity: pending ? 0.6 : 1,
      }}
    >
      <button
        type="button"
        aria-pressed={current === "en"}
        onClick={() => switchTo("en")}
        disabled={pending}
        className="px-2.5 transition-colors"
        style={{
          background: current === "en" ? "var(--ink)" : "transparent",
          color: current === "en" ? "var(--paper)" : "var(--ink-3)",
        }}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={current === "hi"}
        onClick={() => switchTo("hi")}
        disabled={pending}
        className="px-2.5 transition-colors"
        style={{
          background: current === "hi" ? "var(--ink)" : "transparent",
          color: current === "hi" ? "var(--paper)" : "var(--ink-3)",
        }}
      >
        हि
      </button>
    </div>
  );
}
