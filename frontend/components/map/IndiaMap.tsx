"use client";

import * as React from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, GeoJSON } from "react-leaflet";
import type { LatLngBoundsExpression, PathOptions } from "leaflet";
import { useRouter } from "next/navigation";
import type { ScoreRow } from "@/lib/api-types";
import { bandColor } from "@/lib/utils";
import { RiskBadge } from "@/components/district/RiskBadge";
import { HotspotLayer } from "./HotspotLayer";

const INDIA_BOUNDS: LatLngBoundsExpression = [
  [6, 68],
  [36, 98],
];

// Rough centroids per state for marker fallback when district geometries are absent.
const STATE_CENTROIDS: Record<string, [number, number]> = {
  "ANDHRA PRADESH": [15.9129, 79.74],
  "ARUNACHAL PRADESH": [28.218, 94.7278],
  "ASSAM": [26.2006, 92.9376],
  "BIHAR": [25.0961, 85.3131],
  "CHHATTISGARH": [21.2787, 81.8661],
  "GOA": [15.2993, 74.124],
  "GUJARAT": [22.2587, 71.1924],
  "HARYANA": [29.0588, 76.0856],
  "HIMACHAL PRADESH": [31.1048, 77.1734],
  "JHARKHAND": [23.6102, 85.2799],
  "KARNATAKA": [15.3173, 75.7139],
  "KERALA": [10.8505, 76.2711],
  "MADHYA PRADESH": [22.9734, 78.6569],
  "MAHARASHTRA": [19.7515, 75.7139],
  "MANIPUR": [24.6637, 93.9063],
  "MEGHALAYA": [25.467, 91.3662],
  "MIZORAM": [23.1645, 92.9376],
  "NAGALAND": [26.1584, 94.5624],
  "ODISHA": [20.9517, 85.0985],
  "PUNJAB": [31.1471, 75.3412],
  "RAJASTHAN": [27.0238, 74.2179],
  "SIKKIM": [27.533, 88.5122],
  "TAMIL NADU": [11.1271, 78.6569],
  "TELANGANA": [18.1124, 79.0193],
  "TRIPURA": [23.9408, 91.9882],
  "UTTAR PRADESH": [26.8467, 80.9462],
  "UTTARAKHAND": [30.0668, 79.0193],
  "WEST BENGAL": [22.9868, 87.855],
  "DELHI": [28.7041, 77.1025],
  "JAMMU AND KASHMIR": [33.7782, 76.5762],
  "LADAKH": [34.1526, 77.5771],
};

function jitter(lat: number, lng: number, seed: number): [number, number] {
  const r = Math.sin(seed) * 1.2;
  const theta = (seed % 360) * (Math.PI / 180);
  return [lat + r * Math.cos(theta), lng + r * Math.sin(theta)];
}

export interface IndiaMapProps {
  scores: ScoreRow[];
  geojson?: GeoJSON.FeatureCollection | null;
  height?: string;
}

export function IndiaMap({ scores, geojson, height = "560px" }: IndiaMapProps) {
  const router = useRouter();
  const [showHotspots, setShowHotspots] = React.useState(false);

  const byDistrict = React.useMemo(() => {
    const m = new Map<string, ScoreRow>();
    for (const s of scores) {
      m.set(`${s.state}|${s.district}`.toUpperCase(), s);
      m.set(String(s.district_id), s);
    }
    return m;
  }, [scores]);

  const style = React.useCallback(
    (feature?: GeoJSON.Feature): PathOptions => {
      const props = (feature?.properties ?? {}) as Record<string, unknown>;
      const name = String(props.district ?? props.NAME_2 ?? props.DISTRICT ?? props.name ?? "");
      const st = String(props.state ?? props.NAME_1 ?? props.STATE ?? "").toUpperCase();
      const hit = byDistrict.get(`${st}|${name}`.toUpperCase());
      return {
        fillColor: bandColor(hit?.band),
        fillOpacity: hit ? 0.7 : 0.2,
        color: "#334155",
        weight: 0.5,
      };
    },
    [byDistrict]
  );

  return (
    <div style={{ height }} className="relative rounded-md overflow-hidden border">
      <label className="absolute top-3 right-3 z-[1000] flex items-center gap-2 bg-background/95 border rounded-md px-2 py-1 text-xs shadow-sm">
        <input
          type="checkbox"
          checked={showHotspots}
          onChange={(e) => setShowHotspots(e.target.checked)}
          className="accent-red-600"
        />
        Hotspots
      </label>
      <MapContainer
        bounds={INDIA_BOUNDS}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://osm.org">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <HotspotLayer enabled={showHotspots} />

        {geojson ? (
          <GeoJSON
            data={geojson}
            style={style}
            onEachFeature={(feature, layer) => {
              const props = (feature.properties ?? {}) as Record<string, unknown>;
              const name = String(props.district ?? props.NAME_2 ?? "");
              const st = String(props.state ?? props.NAME_1 ?? "").toUpperCase();
              const hit = byDistrict.get(`${st}|${name}`.toUpperCase());
              layer.bindTooltip(
                `<strong>${name}</strong><br/>${hit ? `Score ${hit.risk_score.toFixed(0)} · ${hit.band}` : "No score"}`,
                { sticky: true }
              );
              layer.on("click", () => {
                if (hit) router.push(`/district/${hit.district_id}`);
              });
            }}
          />
        ) : (
          scores.map((s, i) => {
            const base = STATE_CENTROIDS[s.state.toUpperCase()] ?? [22, 80];
            const [lat, lng] = jitter(base[0], base[1], s.district_id);
            return (
              <CircleMarker
                key={`${s.state}|${s.district}|${s.district_id}|${i}`}
                center={[lat, lng]}
                radius={6 + s.risk_score / 18}
                pathOptions={{
                  color: bandColor(s.band),
                  fillColor: bandColor(s.band),
                  fillOpacity: 0.7,
                  weight: 1,
                }}
                eventHandlers={{ click: () => router.push(`/district/${s.district_id}`) }}
              >
                <Tooltip>
                  <div className="text-xs">
                    <div className="font-semibold">{s.district}</div>
                    <div>{s.state}</div>
                    <div>Risk {s.risk_score.toFixed(0)} · {s.band}</div>
                  </div>
                </Tooltip>
                <Popup>
                  <div className="space-y-1">
                    <div className="font-semibold text-sm">{s.district}</div>
                    <div className="text-xs text-muted-foreground">{s.state} · {s.year}</div>
                    <div className="flex items-center gap-2 text-xs">
                      <RiskBadge band={s.band} />
                      <span>{s.risk_score.toFixed(0)}/100</span>
                    </div>
                    <a className="text-xs underline" href={`/district/${s.district_id}`}>View details →</a>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })
        )}
      </MapContainer>
    </div>
  );
}
