"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

function subscribe() {
  return () => {};
}

function getSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const isDark = mounted && (resolvedTheme ?? theme) === "dark";

  return (
    <button
      type="button"
      aria-label="Toggle theme"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="inline-flex h-7 w-7 items-center justify-center transition-colors"
      style={{
        background: "transparent",
        color: "var(--ink-2)",
        border: "1px solid var(--hair-2)",
        fontSize: 14,
        lineHeight: 1,
      }}
    >
      <span aria-hidden>{isDark ? "☼" : "☾"}</span>
    </button>
  );
}
