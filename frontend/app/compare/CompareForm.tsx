"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { DistrictSummary } from "@/lib/api-types";

type Option = {
  value: string;
  name: string;
  state: string;
  label: string;
  risk: number | null;
};

const PRESETS: { label: string; aName: string; bName: string }[] = [
  { label: "BEED vs PUNE", aName: "BEED", bName: "PUNE" },
];

export function CompareForm({
  districts,
  initialA,
  initialB,
  initialScheme,
}: {
  districts: DistrictSummary[];
  initialA?: string;
  initialB?: string;
  initialScheme?: string;
}) {
  const router = useRouter();
  const [a, setA] = React.useState(initialA ?? "");
  const [b, setB] = React.useState(initialB ?? "");
  const [scheme] = React.useState(initialScheme ?? "MGNREGA");

  const options: Option[] = React.useMemo(
    () =>
      districts.map((d) => ({
        value: String(d.id),
        name: d.name,
        state: d.state,
        label: `${titleCase(d.name)} · ${titleCase(d.state)}`,
        risk: d.latest_score?.risk_score ?? null,
      })),
    [districts]
  );

  const optById = React.useMemo(() => {
    const m = new Map<string, Option>();
    options.forEach((o) => m.set(o.value, o));
    return m;
  }, [options]);

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!a || !b || a === b) return;
    router.push(`/compare?a=${a}&b=${b}&scheme=${encodeURIComponent(scheme)}`);
  };

  const swap = () => {
    if (!a && !b) return;
    setA(b);
    setB(a);
  };

  const reset = () => {
    setA("");
    setB("");
    router.push("/compare");
  };

  const applyPreset = (p: { aName: string; bName: string }) => {
    const optA = options.find((o) => o.name.toUpperCase() === p.aName.toUpperCase());
    const optB = options.find((o) => o.name.toUpperCase() === p.bName.toUpperCase());
    if (!optA || !optB) return;
    setA(optA.value);
    setB(optB.value);
    router.push(`/compare?a=${optA.value}&b=${optB.value}&scheme=${encodeURIComponent(scheme)}`);
  };

  const sameSelection = a && b && a === b;

  return (
    <form
      onSubmit={submit}
      className="lw-card"
      style={{ padding: 24, background: "var(--surface)" }}
    >
      <div
        className="grid items-end max-md:!grid-cols-1"
        style={{ gridTemplateColumns: "1fr 56px 1fr auto", gap: 16 }}
      >
        <DistrictPicker
          label="District A"
          value={a}
          onChange={setA}
          options={options}
          selected={a ? optById.get(a) : undefined}
          exclude={b}
        />
        <div className="flex items-center justify-center max-md:!order-3" style={{ paddingBottom: 6 }}>
          <button
            type="button"
            onClick={swap}
            disabled={!a && !b}
            aria-label="Swap districts"
            className="lw-btn lw-btn-ghost lw-btn-sm"
            style={{ height: 38, width: 44, padding: 0, justifyContent: "center" }}
            title="Swap"
          >
            <span className="lw-mono" style={{ fontSize: 16, lineHeight: 1 }}>⇄</span>
          </button>
        </div>
        <DistrictPicker
          label="District B"
          value={b}
          onChange={setB}
          options={options}
          selected={b ? optById.get(b) : undefined}
          exclude={a}
        />
        <div className="flex flex-col gap-2 max-md:!flex-row">
          <button
            type="submit"
            disabled={!a || !b || !!sameSelection}
            className="lw-btn lw-btn-sm"
            style={{ height: 38, justifyContent: "center" }}
          >
            Compare →
          </button>
          {(a || b) && (
            <button
              type="button"
              onClick={reset}
              className="lw-btn lw-btn-ghost lw-btn-sm"
              style={{ height: 38, justifyContent: "center" }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {sameSelection && (
        <div
          className="lw-caption"
          style={{ marginTop: 12, color: "var(--rk-high)" }}
        >
          Pick two different districts.
        </div>
      )}

      <div
        className="flex flex-wrap items-center"
        style={{ marginTop: 18, gap: 10, fontSize: 11 }}
      >
        <span className="lw-cap" style={{ marginRight: 4 }}>Try</span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className="lw-btn lw-btn-ghost lw-btn-sm"
            style={{ height: 28, padding: "0 12px" }}
          >
            {p.label}
          </button>
        ))}
        <span className="lw-caption ml-auto" style={{ color: "var(--ink-3)" }}>
          {options.length.toLocaleString("en-IN")} districts available
        </span>
      </div>
    </form>
  );
}

function DistrictPicker({
  label,
  onChange,
  options,
  selected,
  exclude,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  selected?: Option;
  exclude?: string;
}) {
  const [q, setQ] = React.useState(selected?.label ?? "");
  const [prevSelectedLabel, setPrevSelectedLabel] = React.useState(selected?.label);
  const [open, setOpen] = React.useState(false);
  const [rawActiveIdx, setActiveIdx] = React.useState(0);
  const inputId = React.useId();
  const wrapRef = React.useRef<HTMLDivElement>(null);

  // Sync from parent when the externally-selected option changes (e.g. swap).
  // React-recommended setState-during-render pattern for prop-derived state.
  if (prevSelectedLabel !== selected?.label) {
    setPrevSelectedLabel(selected?.label);
    setQ(selected?.label ?? "");
  }

  const filtered = React.useMemo(() => {
    const ql = q.trim().toLowerCase();
    let pool = options;
    if (exclude) pool = pool.filter((o) => o.value !== exclude);
    if (!ql) return pool.slice(0, 50);
    return pool
      .filter((o) => o.label.toLowerCase().includes(ql))
      .slice(0, 60);
  }, [q, options, exclude]);

  // Clamp the active index when the filtered list shrinks. Derive at render
  // instead of resetting state in an effect.
  const activeIdx = filtered.length > 0 ? Math.min(rawActiveIdx, filtered.length - 1) : 0;

  React.useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const choose = (o: Option) => {
    onChange(o.value);
    setQ(o.label);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && filtered[activeIdx]) {
        e.preventDefault();
        choose(filtered[activeIdx]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const cleared = () => {
    onChange("");
    setQ("");
    setOpen(true);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <label
        htmlFor={inputId}
        className="lw-cap"
        style={{ display: "block", marginBottom: 6 }}
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            if (selected && e.target.value !== selected.label) onChange("");
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Start typing — e.g. BEED"
          autoComplete="off"
          className="lw-mono"
          style={{
            width: "100%",
            height: 38,
            padding: "0 36px 0 12px",
            fontSize: 13,
            border: "1px solid var(--hair-2)",
            borderRadius: 4,
            background: "var(--paper)",
            color: "var(--ink)",
            outline: "none",
          }}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${inputId}-listbox`}
        />
        {q && (
          <button
            type="button"
            onClick={cleared}
            aria-label="Clear"
            className="lw-mono"
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              border: 0,
              background: "transparent",
              color: "var(--ink-3)",
              fontSize: 14,
              cursor: "pointer",
              padding: "4px 6px",
            }}
          >
            ×
          </button>
        )}
      </div>
      {open && filtered.length > 0 && (
        <ul
          id={`${inputId}-listbox`}
          role="listbox"
          className="lw-mono"
          style={{
            position: "absolute",
            zIndex: 30,
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            maxHeight: 280,
            overflowY: "auto",
            border: "1px solid var(--hair-2)",
            background: "var(--paper)",
            borderRadius: 4,
            boxShadow: "0 6px 20px -8px rgba(20,19,15,0.25)",
            fontSize: 12,
          }}
        >
          {filtered.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={i === activeIdx}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              style={{
                padding: "8px 12px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
                background: i === activeIdx ? "var(--paper-2)" : "transparent",
                borderBottom: i < filtered.length - 1 ? "1px solid var(--hair)" : "none",
              }}
            >
              <span style={{ flex: 1, color: "var(--ink)" }}>
                {titleCase(o.name)}
                <span style={{ color: "var(--ink-3)", marginLeft: 8 }}>
                  · {titleCase(o.state)}
                </span>
              </span>
              {o.risk !== null && (
                <span
                  className="lw-tnum"
                  style={{
                    fontSize: 11,
                    color: scoreColor(o.risk),
                    fontWeight: 600,
                    minWidth: 28,
                    textAlign: "right",
                  }}
                  title={`Risk ${o.risk.toFixed(0)}/100`}
                >
                  {o.risk.toFixed(0)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {open && filtered.length === 0 && (
        <div
          className="lw-caption"
          style={{
            position: "absolute",
            zIndex: 30,
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            padding: "10px 12px",
            border: "1px solid var(--hair-2)",
            background: "var(--paper)",
            borderRadius: 4,
          }}
        >
          No match for &ldquo;{q}&rdquo;
        </div>
      )}
    </div>
  );
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(" ");
}

function scoreColor(score: number): string {
  if (score >= 81) return "var(--rk-crit)";
  if (score >= 61) return "var(--rk-high)";
  if (score >= 31) return "var(--rk-mod)";
  return "var(--rk-low)";
}
