"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useFilters, filtersToQuery } from "@/stores/filters";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SCHEMES = ["MGNREGA", "PMAY-G"];
const BANDS = ["Low", "Moderate", "High", "Critical"];

export function FilterBar({ states, years }: { states: string[]; years: number[] }) {
  const router = useRouter();
  const search = useSearchParams();
  const {
    scheme,
    year,
    state,
    minRisk,
    band,
    setScheme,
    setYear,
    setState,
    setMinRisk,
    setBand,
    reset,
    hydrate,
  } = useFilters();

  React.useEffect(() => {
    hydrate(new URLSearchParams(search.toString()));
  }, [search, hydrate]);

  const syncUrl = React.useCallback(
    (
      patch: Partial<{
        scheme: string;
        year: number | null;
        state: string | null;
        minRisk: number;
        band: string | null;
      }>,
    ) => {
      const next = { scheme, year, state, minRisk, band, ...patch };
      const qs = filtersToQuery(next);
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    },
    [router, scheme, year, state, minRisk, band],
  );

  const activeCount =
    (year !== null ? 1 : 0) +
    (state ? 1 : 0) +
    (band ? 1 : 0) +
    (minRisk > 0 ? 1 : 0);

  return (
    <div className="lw-filter-stack">
      <div className="lw-filter-group">
        <label htmlFor="f-scheme" className="lw-filter-label">
          Scheme
        </label>
        <Select
          value={scheme}
          onValueChange={(v) => {
            setScheme(v);
            syncUrl({ scheme: v });
          }}
        >
          <SelectTrigger id="f-scheme" className="lw-filter-trigger">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SCHEMES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="lw-filter-group">
        <label htmlFor="f-year" className="lw-filter-label">
          Year
        </label>
        <Select
          value={year ? String(year) : "__all"}
          onValueChange={(v) => {
            const y = v === "__all" ? null : Number(v);
            setYear(y);
            syncUrl({ year: y });
          }}
        >
          <SelectTrigger id="f-year" className="lw-filter-trigger">
            <SelectValue placeholder="All years" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All years</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="lw-filter-group">
        <label htmlFor="f-state" className="lw-filter-label">
          State
        </label>
        <Select
          value={state ?? "__all"}
          onValueChange={(v) => {
            const s = v === "__all" ? null : v;
            setState(s);
            syncUrl({ state: s });
          }}
        >
          <SelectTrigger id="f-state" className="lw-filter-trigger">
            <SelectValue placeholder="All states" />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="__all">All states</SelectItem>
            {states.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="lw-filter-group">
        <label htmlFor="f-band" className="lw-filter-label">
          Band
        </label>
        <Select
          value={band ?? "__all"}
          onValueChange={(v) => {
            const b = v === "__all" ? null : v;
            setBand(b);
            syncUrl({ band: b });
          }}
        >
          <SelectTrigger id="f-band" className="lw-filter-trigger">
            <SelectValue placeholder="All bands" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All bands</SelectItem>
            {BANDS.map((b) => (
              <SelectItem key={b} value={b}>
                {b}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="lw-filter-group">
        <div className="flex items-baseline justify-between" style={{ marginBottom: 10 }}>
          <label htmlFor="f-min" className="lw-filter-label" style={{ marginBottom: 0 }}>
            Min risk score
          </label>
          <span
            className="lw-mono lw-tnum"
            style={{ fontSize: 12, color: "var(--ink)" }}
          >
            {minRisk}
          </span>
        </div>
        <input
          id="f-min"
          type="range"
          min={0}
          max={100}
          step={5}
          value={minRisk}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMinRisk(v);
            syncUrl({ minRisk: v });
          }}
          className="lw-filter-range"
        />
        <div
          className="flex items-center justify-between"
          style={{ marginTop: 6 }}
        >
          <span className="lw-mono" style={{ fontSize: 10, color: "var(--ink-4)" }}>
            0
          </span>
          <span className="lw-mono" style={{ fontSize: 10, color: "var(--ink-4)" }}>
            100
          </span>
        </div>
      </div>

      <div
        style={{
          paddingTop: 22,
          marginTop: 22,
          borderTop: "1px solid var(--hair)",
        }}
      >
        <button
          type="button"
          onClick={() => {
            reset();
            router.replace("?", { scroll: false });
          }}
          className="lw-btn lw-btn-ghost lw-btn-sm"
          style={{ width: "100%", justifyContent: "center" }}
          disabled={activeCount === 0}
        >
          {activeCount > 0
            ? `Reset · ${activeCount} active`
            : "All filters cleared"}
        </button>
      </div>
    </div>
  );
}
