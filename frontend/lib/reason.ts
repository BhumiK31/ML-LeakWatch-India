// Display-time cleanup for reason narratives produced by the ML pipeline.
//
// The backend reason template `fund_zscore.high` produces phrases like
// "Total funds are -1.0σ above the national mean." when a feature contributes
// positively (pushes the flag up) even though the raw value is negative.
// That wording is correct mathematically but confusing in plain English, so we
// post-process at the boundary.

export function cleanupReason(text: string): string {
  let t = text;

  // Negative sigma stated as "above" → flip wording to "below" with positive value
  t = t.replace(
    /-([\d.]+)σ\s+above\s+the\s+national\s+mean/g,
    "$1σ below the national mean",
  );
  t = t.replace(
    /-([\d.]+)σ\s+above\s+its\s+state\s+peers/g,
    "$1σ below its state peers",
  );

  // ±0.0σ wording is meaningless — describe as "in line with"
  t = t.replace(
    /[+-]?0\.0σ\s+above\s+the\s+national\s+mean/g,
    "in line with the national mean",
  );
  t = t.replace(
    /[+-]?0\.0σ\s+above\s+its\s+state\s+peers/g,
    "in line with its state peers",
  );

  // Per-household spend == 0 is below norm, not above
  t = t.replace(
    /Per-household spend is 0 — well above national norm\.?/g,
    "Per-household spend is essentially zero — far below the national norm.",
  );

  return t;
}

export function splitReason(text: string): string[] {
  return cleanupReason(text)
    .split(/(?<=[.!?])\s+(?=[A-Z|])/)
    .map((s) => s.trim())
    .filter(Boolean);
}
