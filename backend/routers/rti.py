from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.schemas import RTIAuthorityOut, RTILetterOut
from backend.services.rti import build_rti_letter, render_rti_pdf

router = APIRouter(prefix="/api/rti", tags=["rti"])


def _to_out(letter) -> RTILetterOut:
    return RTILetterOut(
        title=letter.title,
        body=letter.body,
        authority=(
            RTIAuthorityOut(
                state=letter.authority.state,
                designation=letter.authority.designation,
                address=letter.authority.address,
                email=letter.authority.email,
            )
            if letter.authority
            else None
        ),
        district=letter.district,
        state=letter.state,
        scheme=letter.scheme,
        year=letter.year,
    )


@router.get("/{district_id}", response_model=RTILetterOut)
def get_rti(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    name: str | None = Query(None, description="Requester name"),
    address: str | None = Query(None, description="Requester address"),
    db: Session = Depends(get_db),
) -> RTILetterOut:
    letter = build_rti_letter(db, district_id, scheme, year, name, address)
    if not letter:
        raise HTTPException(404, "District or scheme not found")
    return _to_out(letter)


@router.get("/{district_id}/text")
def get_rti_text(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    name: str | None = Query(None),
    address: str | None = Query(None),
    db: Session = Depends(get_db),
) -> PlainTextResponse:
    letter = build_rti_letter(db, district_id, scheme, year, name, address)
    if not letter:
        raise HTTPException(404, "District or scheme not found")
    return PlainTextResponse(letter.body)


@router.get("/{district_id}/pdf")
def get_rti_pdf(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    name: str | None = Query(None),
    address: str | None = Query(None),
    db: Session = Depends(get_db),
) -> Response:
    letter = build_rti_letter(db, district_id, scheme, year, name, address)
    if not letter:
        raise HTTPException(404, "District or scheme not found")
    pdf = render_rti_pdf(letter)
    safe = letter.district.lower().replace(" ", "-")
    headers = {
        "content-disposition": f'attachment; filename="rti-{safe}-{letter.year or "all"}.pdf"',
    }
    return Response(content=pdf, media_type="application/pdf", headers=headers)
