from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import Scheme
from backend.schemas import SchemeOut

router = APIRouter(prefix="/api", tags=["schemes"])


@router.get("/schemes", response_model=list[SchemeOut])
def list_schemes(db: Session = Depends(get_db)) -> list[SchemeOut]:
    return [SchemeOut.model_validate(s) for s in db.query(Scheme).order_by(Scheme.id).all()]
