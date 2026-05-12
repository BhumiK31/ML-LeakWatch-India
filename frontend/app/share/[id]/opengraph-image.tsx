import { ImageResponse } from "next/og";
import { api, ApiError } from "@/lib/api";
import { bandColor } from "@/lib/utils";

export const runtime = "nodejs";
export const alt = "LeakWatch shared snapshot";
export const contentType = "image/png";
export const size = { width: 1200, height: 630 };

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let title = "LeakWatch";
  let band: string | null = null;
  let score: number | null = null;
  let year: number | null = null;
  try {
    const snap = await api.snapshot(id);
    title = snap.title;
    band = snap.band;
    score = snap.risk_score;
    year = snap.year;
  } catch (e) {
    if (!(e instanceof ApiError)) {
      // ignore
    }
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
          background: "linear-gradient(135deg,#0a0a0a 0%,#1f2937 100%)",
          color: "#fafafa",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 32, letterSpacing: 2, opacity: 0.7 }}>LEAKWATCH</div>
          {year && <div style={{ fontSize: 28, opacity: 0.6 }}>FY {year}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05 }}>{title}</div>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
          <div style={{ fontSize: 180, fontWeight: 800, color: bandColor(band) }}>
            {score !== null ? Math.round(score) : "—"}
          </div>
          <div style={{ fontSize: 32, opacity: 0.7 }}>/100 risk · {band ?? "—"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
