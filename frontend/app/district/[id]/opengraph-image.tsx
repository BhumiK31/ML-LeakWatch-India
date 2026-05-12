import { ImageResponse } from "next/og";
import { api, ApiError } from "@/lib/api";
import { bandColor } from "@/lib/utils";

export const runtime = "nodejs";
export const alt = "LeakWatch district risk report";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let name = "District";
  let state = "";
  let score: number | null = null;
  let band: string | null = null;
  try {
    const d = await api.district(id);
    name = d.name;
    state = d.state;
    score = d.latest_score?.risk_score ?? null;
    band = d.latest_score?.band ?? null;
  } catch (e) {
    if (!(e instanceof ApiError)) {}
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 60,
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 32, letterSpacing: 2, opacity: 0.6 }}>LEAKWATCH</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
          <div style={{ fontSize: 36, opacity: 0.7 }}>{state}</div>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
          <div style={{ fontSize: 160, fontWeight: 800, color: bandColor(band) }}>
            {score !== null ? Math.round(score) : "—"}
          </div>
          <div style={{ fontSize: 32, opacity: 0.6 }}>/100 risk · {band ?? "—"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
