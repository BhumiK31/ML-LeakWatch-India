"""Geospatial hotspot detection — DBSCAN on district centroids weighted by risk.

Run: ``python -m ml.hotspots`` (writes Hotspot rows for the latest scoring year).

Centroids are taken from a static lookup (state centroid + per-district jitter)
unless real district lat/lon become available. The clustering uses haversine
distance via scikit-learn's BallTree.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from datetime import datetime, timezone

import numpy as np
from sklearn.cluster import DBSCAN
from sqlalchemy.orm import Session

from backend.db import SessionLocal
from backend.models import District, Hotspot, Score, State

# Same lookup as the frontend map — keeps the two views consistent.
STATE_CENTROIDS: dict[str, tuple[float, float]] = {
    "ANDHRA PRADESH": (15.9129, 79.74),
    "ARUNACHAL PRADESH": (28.218, 94.7278),
    "ASSAM": (26.2006, 92.9376),
    "BIHAR": (25.0961, 85.3131),
    "CHHATTISGARH": (21.2787, 81.8661),
    "GOA": (15.2993, 74.124),
    "GUJARAT": (22.2587, 71.1924),
    "HARYANA": (29.0588, 76.0856),
    "HIMACHAL PRADESH": (31.1048, 77.1734),
    "JHARKHAND": (23.6102, 85.2799),
    "KARNATAKA": (15.3173, 75.7139),
    "KERALA": (10.8505, 76.2711),
    "MADHYA PRADESH": (22.9734, 78.6569),
    "MAHARASHTRA": (19.7515, 75.7139),
    "MANIPUR": (24.6637, 93.9063),
    "MEGHALAYA": (25.467, 91.3662),
    "MIZORAM": (23.1645, 92.9376),
    "NAGALAND": (26.1584, 94.5624),
    "ODISHA": (20.9517, 85.0985),
    "PUNJAB": (31.1471, 75.3412),
    "RAJASTHAN": (27.0238, 74.2179),
    "SIKKIM": (27.533, 88.5122),
    "TAMIL NADU": (11.1271, 78.6569),
    "TELANGANA": (18.1124, 79.0193),
    "TRIPURA": (23.9408, 91.9882),
    "UTTAR PRADESH": (26.8467, 80.9462),
    "UTTARAKHAND": (30.0668, 79.0193),
    "WEST BENGAL": (22.9868, 87.855),
    "DELHI": (28.7041, 77.1025),
    "JAMMU AND KASHMIR": (33.7782, 76.5762),
    "LADAKH": (34.1526, 77.5771),
}


def _jitter(lat: float, lng: float, seed: int) -> tuple[float, float]:
    r = math.sin(seed) * 1.0
    theta = (seed % 360) * (math.pi / 180)
    return lat + r * math.cos(theta), lng + r * math.sin(theta)


@dataclass
class _Pt:
    district_id: int
    lat: float
    lon: float
    risk: float


HOTSPOT_RISK_FLOOR = 30.0  # Moderate+ — anything below is not journalist-worthy.


def _collect_points(db: Session, year: int, scheme_id: int | None) -> list[_Pt]:
    q = (
        db.query(Score, District, State)
        .join(District, District.id == Score.district_id)
        .join(State, State.id == District.state_id)
        .filter(Score.year == year, Score.risk_score >= HOTSPOT_RISK_FLOOR)
    )
    if scheme_id is not None:
        q = q.filter(Score.scheme_id == scheme_id)

    out: list[_Pt] = []
    for score, district, state in q.all():
        base = STATE_CENTROIDS.get(state.name.upper())
        if not base:
            continue
        lat, lon = _jitter(base[0], base[1], district.id)
        out.append(
            _Pt(
                district_id=district.id,
                lat=lat,
                lon=lon,
                risk=float(score.risk_score),
            )
        )
    return out


def cluster(points: list[_Pt], eps_km: float = 150.0, min_samples: int = 3) -> dict[int, list[_Pt]]:
    if not points:
        return {}
    coords_rad = np.radians([(p.lat, p.lon) for p in points])
    eps_rad = eps_km / 6371.0
    db = DBSCAN(eps=eps_rad, min_samples=min_samples, metric="haversine")
    labels = db.fit_predict(coords_rad)
    clusters: dict[int, list[_Pt]] = {}
    for label, p in zip(labels, points):
        if label == -1:
            continue
        clusters.setdefault(int(label), []).append(p)
    return clusters


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def persist(db: Session, clusters: dict[int, list[_Pt]]) -> int:
    db.query(Hotspot).delete()
    now = datetime.now(timezone.utc)
    written = 0
    for cid, pts in clusters.items():
        if not pts:
            continue
        weights = np.array([p.risk for p in pts])
        lat = float(np.average([p.lat for p in pts], weights=weights))
        lon = float(np.average([p.lon for p in pts], weights=weights))
        radius = max(
            50.0,
            max(_haversine_km(lat, lon, p.lat, p.lon) for p in pts),
        )
        avg_risk = float(weights.mean())
        member_ids = [p.district_id for p in pts]
        db.add(
            Hotspot(
                cluster_id=cid,
                centroid_lat=lat,
                centroid_lon=lon,
                member_district_ids=json.dumps(member_ids),
                avg_risk=avg_risk,
                radius_km=radius,
                computed_at=now,
            )
        )
        written += 1
    db.commit()
    return written


def run(year: int | None = None, scheme_id: int | None = None) -> dict[str, int]:
    db = SessionLocal()
    try:
        if year is None:
            row = db.query(Score).order_by(Score.year.desc()).first()
            year = row.year if row else datetime.now(timezone.utc).year
        pts = _collect_points(db, year, scheme_id)
        clusters = cluster(pts)
        n = persist(db, clusters)
        return {"year": year, "points": len(pts), "clusters": n}
    finally:
        db.close()


if __name__ == "__main__":
    import sys

    result = run()
    sys.stdout.write(json.dumps(result) + "\n")
