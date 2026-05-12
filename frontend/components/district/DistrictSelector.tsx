"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Option = {
  district_id: number;
  district: string;
  state: string;
};

export function DistrictSelector({ options }: { options: Option[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return options
      .filter(
        (o) =>
          o.district.toLowerCase().includes(q) ||
          o.state.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [options, query]);

  const go = (id: number) => {
    router.push(`/district/${id}`);
  };

  return (
    <div className="relative w-full max-w-md">
      <div className="flex" style={{ gap: 10 }}>
        <input
          type="text"
          placeholder="Search any district (e.g. Beed, Barmer)…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          className="flex-1"
          style={{
            height: 44,
            padding: "0 14px",
            border: "1px solid var(--hair-2)",
            background: "var(--surface)",
            fontSize: 14,
            color: "var(--ink)",
            fontFamily: "var(--font-sans)",
            outline: "none",
            borderRadius: 0,
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches[0]) go(matches[0].district_id);
          }}
        />
        <button
          type="button"
          disabled={!matches.length}
          onClick={() => matches[0] && go(matches[0].district_id)}
          className="lw-btn"
          style={{ height: 44 }}
        >
          Open →
        </button>
      </div>
      {open && matches.length > 0 && (
        <ul
          className="absolute z-20 m-0 list-none p-0 w-full"
          style={{
            marginTop: 4,
            border: "1px solid var(--ink)",
            background: "var(--surface)",
            boxShadow: "0 6px 28px rgba(20,19,15,0.08)",
          }}
        >
          {matches.map((m, idx) => (
            <li
              key={m.district_id}
              style={{
                borderTop: idx === 0 ? undefined : "1px solid var(--hair)",
              }}
            >
              <button
                type="button"
                className="w-full text-left transition-colors hover:[background:var(--paper-2)]"
                style={{
                  padding: "12px 14px",
                  fontSize: 13,
                  background: "transparent",
                  border: 0,
                  cursor: "pointer",
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(m.district_id);
                }}
              >
                <span style={{ fontWeight: 500, color: "var(--ink)" }}>{m.district}</span>
                <span className="lw-mono" style={{ marginLeft: 8, color: "var(--ink-3)", fontSize: 11 }}>
                  {m.state}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
