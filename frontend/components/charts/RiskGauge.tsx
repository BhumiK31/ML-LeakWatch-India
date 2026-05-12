"use client";

import { bandColor } from "@/lib/utils";

export function RiskGauge({
  score,
  band,
  size = 200,
}: {
  score: number;
  band?: string | null;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = size / 2 - 12;
  const c = Math.PI * r;
  const offset = c * (1 - clamped / 100);
  const color = bandColor(band);

  return (
    <div className="flex flex-col items-center" role="img" aria-label={`Risk score ${score.toFixed(0)}, band ${band ?? ""}`}>
      <svg width={size} height={size / 2 + 16} viewBox={`0 0 ${size} ${size / 2 + 16}`}>
        <path
          d={`M 12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`}
          fill="none"
          stroke="currentColor"
          className="text-muted"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d={`M 12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
        <text
          x="50%"
          y={size / 2 - 8}
          textAnchor="middle"
          fontSize={size / 5}
          fontWeight="700"
          fill="currentColor"
        >
          {clamped.toFixed(0)}
        </text>
        <text
          x="50%"
          y={size / 2 + 12}
          textAnchor="middle"
          fontSize="12"
          className="fill-muted-foreground"
        >
          /100
        </text>
      </svg>
    </div>
  );
}
