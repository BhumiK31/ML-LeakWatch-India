import { cn } from "@/lib/utils";

const CLASS_BY_BAND: Record<string, string> = {
  Low: "lw-rb-low",
  Moderate: "lw-rb-mod",
  High: "lw-rb-high",
  Critical: "lw-rb-crit",
};

const SYMBOL_BY_BAND: Record<string, string> = {
  Low: "●",
  Moderate: "◐",
  High: "◑",
  Critical: "◕",
};

export function RiskBadge({ band, className }: { band: string | null | undefined; className?: string }) {
  const key = band ?? "";
  const cls = CLASS_BY_BAND[key] ?? "lw-rb-unk";
  const sym = SYMBOL_BY_BAND[key] ?? "○";
  return (
    <span className={cn("lw-rb", cls, className)} aria-label={`Risk band ${band ?? "unknown"}`}>
      <span aria-hidden className="lw-rb-symbol">{sym}</span>
      {band ?? "Unknown"}
    </span>
  );
}
