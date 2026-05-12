import { bandColor } from "@/lib/utils";

const BANDS = ["Low", "Moderate", "High", "Critical"] as const;

export function MapLegend() {
  return (
    <div
      style={{
        background: "color-mix(in srgb, var(--surface) 92%, transparent)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        border: "1px solid var(--hair-2)",
        padding: "12px 14px",
        minWidth: 124,
      }}
    >
      <div
        className="lw-cap"
        style={{ marginBottom: 10, color: "var(--ink-2)" }}
      >
        Risk band
      </div>
      <div className="flex flex-col" style={{ gap: 7 }}>
        {BANDS.map((b) => (
          <div key={b} className="flex items-center" style={{ gap: 9 }}>
            <span
              aria-hidden
              style={{
                display: "inline-block",
                height: 10,
                width: 10,
                background: bandColor(b),
              }}
            />
            <span
              style={{
                fontSize: 11,
                color: "var(--ink-2)",
                letterSpacing: "0.01em",
              }}
            >
              {b}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
