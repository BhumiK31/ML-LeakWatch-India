from __future__ import annotations

import json

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import Hotspot
from backend.schemas import HotspotOut

router = APIRouter(prefix="/api/hotspots", tags=["hotspots"])


@router.get("", response_model=list[HotspotOut])
def list_hotspots(db: Session = Depends(get_db)) -> list[HotspotOut]:
    rows = db.query(Hotspot).order_by(Hotspot.avg_risk.desc()).all()
    out: list[HotspotOut] = []
    for r in rows:
        try:
            members = json.loads(r.member_district_ids)
        except (TypeError, ValueError):
            members = []
        out.append(
            HotspotOut(
                cluster_id=r.cluster_id,
                centroid_lat=float(r.centroid_lat),
                centroid_lon=float(r.centroid_lon),
                avg_risk=float(r.avg_risk),
                radius_km=float(r.radius_km),
                member_district_ids=members,
                computed_at=r.computed_at,
            )
        )
    return out


@router.post("/recompute")
def recompute() -> dict:
    from ml.hotspots import run

    return run()
