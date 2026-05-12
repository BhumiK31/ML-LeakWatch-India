"use client";

import * as React from "react";
import { Circle, Tooltip } from "react-leaflet";
import { api } from "@/lib/api";
import type { Hotspot } from "@/lib/api-types";

export function HotspotLayer({ enabled }: { enabled: boolean }) {
  const [hotspots, setHotspots] = React.useState<Hotspot[]>([]);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    if (!enabled || loaded) return;
    let cancelled = false;
    api
      .hotspots()
      .then((rows) => {
        if (!cancelled) {
          setHotspots(rows);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, loaded]);

  if (!enabled) return null;
  return (
    <>
      {hotspots.map((h) => (
        <Circle
          key={h.cluster_id}
          center={[h.centroid_lat, h.centroid_lon]}
          radius={h.radius_km * 1000}
          pathOptions={{
            color: "#dc2626",
            fillColor: "#dc2626",
            fillOpacity: Math.min(0.35, 0.1 + h.avg_risk / 400),
            weight: 1,
          }}
        >
          <Tooltip sticky>
            <div className="text-xs">
              <div className="font-semibold">Hotspot #{h.cluster_id}</div>
              <div>Avg risk {h.avg_risk.toFixed(0)}</div>
              <div>{h.member_district_ids.length} districts</div>
              <div className="text-muted-foreground">~{h.radius_km.toFixed(0)} km radius</div>
            </div>
          </Tooltip>
        </Circle>
      ))}
    </>
  );
}
