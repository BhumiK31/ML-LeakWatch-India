from __future__ import annotations

import json

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import State
from backend.schemas import StateOut

router = APIRouter(prefix="/api", tags=["states"])


@router.get("/states", response_model=list[StateOut])
def list_states(db: Session = Depends(get_db)) -> list[StateOut]:
    out: list[StateOut] = []
    for s in db.query(State).order_by(State.name).all():
        out.append(
            StateOut(
                id=s.id,
                code=s.code,
                name=s.name,
                geometry=json.loads(s.geometry) if s.geometry else None,
            )
        )
    return out
