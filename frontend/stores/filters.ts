"use client";

import { create } from "zustand";

export interface FilterState {
  scheme: string;
  year: number | null;
  state: string | null;
  minRisk: number;
  band: string | null;

  setScheme: (s: string) => void;
  setYear: (y: number | null) => void;
  setState: (s: string | null) => void;
  setMinRisk: (n: number) => void;
  setBand: (b: string | null) => void;
  reset: () => void;
  hydrate: (params: URLSearchParams) => void;
}

const DEFAULTS = {
  scheme: "MGNREGA",
  year: null as number | null,
  state: null as string | null,
  minRisk: 0,
  band: null as string | null,
};

export const useFilters = create<FilterState>((set) => ({
  ...DEFAULTS,
  setScheme: (scheme) => set({ scheme }),
  setYear: (year) => set({ year }),
  setState: (state) => set({ state }),
  setMinRisk: (minRisk) => set({ minRisk }),
  setBand: (band) => set({ band }),
  reset: () => set({ ...DEFAULTS }),
  hydrate: (params) =>
    set({
      scheme: params.get("scheme") ?? DEFAULTS.scheme,
      year: params.get("year") ? Number(params.get("year")) : null,
      state: params.get("state"),
      minRisk: params.get("min_risk") ? Number(params.get("min_risk")) : 0,
      band: params.get("band"),
    }),
}));

export function filtersToQuery(s: Pick<FilterState, "scheme" | "year" | "state" | "minRisk" | "band">): string {
  const q = new URLSearchParams();
  if (s.scheme && s.scheme !== DEFAULTS.scheme) q.set("scheme", s.scheme);
  if (s.year !== null) q.set("year", String(s.year));
  if (s.state) q.set("state", s.state);
  if (s.minRisk > 0) q.set("min_risk", String(s.minRisk));
  if (s.band) q.set("band", s.band);
  return q.toString();
}
