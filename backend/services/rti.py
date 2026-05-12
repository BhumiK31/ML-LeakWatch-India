"""RTI helper — generate pre-filled RTI request letters for flagged districts."""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
from sqlalchemy.orm import Session

from backend.config import PROJECT_ROOT
from backend.models import District, Score, Scheme, YearlyData

AUTHORITIES_CSV = PROJECT_ROOT / "data" / "external" / "rti_authorities.csv"


@dataclass
class Authority:
    state: str
    designation: str
    address: str
    email: str | None = None


@lru_cache
def _load_authorities() -> dict[str, Authority]:
    out: dict[str, Authority] = {}
    if not AUTHORITIES_CSV.exists():
        return out
    with AUTHORITIES_CSV.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            key = row["state"].strip().upper()
            out[key] = Authority(
                state=row["state"].strip(),
                designation=row["authority_designation"].strip(),
                address=row["office_address"].strip(),
                email=(row.get("email") or "").strip() or None,
            )
    return out


def authority_for(state: str) -> Authority | None:
    return _load_authorities().get(state.strip().upper())


@dataclass
class RTILetter:
    title: str
    body: str
    authority: Authority | None
    district: str
    state: str
    scheme: str
    year: int | None
    requester_name: str | None = None
    requester_address: str | None = None


def _yoy_change(curr: float | None, prev: float | None) -> float | None:
    if curr is None or prev is None or prev == 0:
        return None
    return ((curr - prev) / prev) * 100.0


def build_rti_letter(
    db: Session,
    district_id: int,
    scheme_slug: str = "MGNREGA",
    year: int | None = None,
    requester_name: str | None = None,
    requester_address: str | None = None,
) -> RTILetter | None:
    district = db.get(District, district_id)
    if not district:
        return None
    scheme = db.query(Scheme).filter_by(slug=scheme_slug.upper()).one_or_none()
    if not scheme:
        return None

    yearly = (
        db.query(YearlyData)
        .filter(YearlyData.district_id == district_id, YearlyData.scheme_id == scheme.id)
        .order_by(YearlyData.year.asc())
        .all()
    )
    scores = (
        db.query(Score)
        .filter(Score.district_id == district_id, Score.scheme_id == scheme.id)
        .order_by(Score.year.asc())
        .all()
    )
    target = year
    if target is None and scores:
        target = scores[-1].year
    elif target is None and yearly:
        target = yearly[-1].year

    score_for_year = next((s for s in scores if s.year == target), None)
    yearly_for_year = next((y for y in yearly if y.year == target), None)
    yearly_prev = next(
        (y for y in yearly if target is not None and y.year == target - 1),
        None,
    )

    funds_change = _yoy_change(
        yearly_for_year.funds if yearly_for_year else None,
        yearly_prev.funds if yearly_prev else None,
    )

    anomaly_lines: list[str] = []
    if score_for_year:
        anomaly_lines.append(
            f"LeakWatch's anomaly detection model flagged this district with a risk "
            f"score of {score_for_year.risk_score:.0f}/100 ({score_for_year.band}) for FY {target}."
        )
    if funds_change is not None and yearly_for_year and yearly_for_year.funds is not None:
        direction = "increased" if funds_change >= 0 else "decreased"
        anomaly_lines.append(
            f"Reported funds {direction} by {abs(funds_change):.0f}% year-on-year, "
            f"reaching ₹{yearly_for_year.funds / 1e7:.2f} crore in FY {target}."
        )
    if score_for_year and score_for_year.reason:
        anomaly_lines.append(f"Model reasoning: {score_for_year.reason}")
    anomaly_text = " ".join(anomaly_lines) or (
        "Public datasets indicate possible irregularities in scheme expenditure for this district."
    )

    authority = authority_for(district.state.name)

    today = datetime.now(timezone.utc).strftime("%d %B %Y")
    requester_block = (
        (requester_name or "[Your Name]") + "\n" + (requester_address or "[Your Address]")
    )
    to_block = (
        (authority.designation if authority else f"State Public Information Officer (Rural Development), {district.state.name}")
        + "\n"
        + (authority.address if authority else "[State Secretariat Address]")
    )

    questions = [
        f"Provide the work-order register for {scheme.slug} works sanctioned in {district.name} district during FY {target}.",
        f"Provide the muster rolls (job card-wise attendance) for {scheme.slug} works in {district.name} for FY {target}.",
        f"Provide payment vouchers, fund transfer orders, and bank-credit confirmations for FY {target} {scheme.slug} expenditure in {district.name}.",
        "Provide a copy of the social audit report (if conducted) and action-taken report on its findings.",
        "Provide the list of contractors/implementing agencies engaged and the procurement process followed.",
    ]
    questions_text = "\n".join(f"{i + 1}. {q}" for i, q in enumerate(questions))

    body = (
        f"{requester_block}\n\n"
        f"Date: {today}\n\n"
        f"To,\n{to_block}\n\n"
        f"Subject: Request for information under the Right to Information Act, 2005 — "
        f"{scheme.slug} expenditure in {district.name} district for FY {target}\n\n"
        f"Sir/Madam,\n\n"
        f"Under Section 6 of the Right to Information Act, 2005, I request the following "
        f"information regarding the implementation of {scheme.slug} in {district.name} district, "
        f"{district.state.name}, during financial year {target}.\n\n"
        f"Background: {anomaly_text}\n\n"
        f"Information sought:\n{questions_text}\n\n"
        f"I am enclosing the prescribed application fee. If the requested information is held by "
        f"another public authority, kindly transfer this application under Section 6(3) and inform "
        f"me accordingly. If any portion of this request is denied, please cite the specific "
        f"section of the Act under which such denial is made.\n\n"
        f"Yours faithfully,\n\n\n"
        f"{requester_name or '[Signature]'}\n"
    )

    title = (
        f"RTI Request — {scheme.slug} expenditure in {district.name}, "
        f"{district.state.name}, FY {target}"
    )
    return RTILetter(
        title=title,
        body=body,
        authority=authority,
        district=district.name,
        state=district.state.name,
        scheme=scheme.slug,
        year=target,
        requester_name=requester_name,
        requester_address=requester_address,
    )


def render_rti_pdf(letter: RTILetter) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        title=letter.title,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54,
    )
    styles = getSampleStyleSheet()
    story = []
    for block in letter.body.split("\n\n"):
        story.append(Paragraph(block.replace("\n", "<br/>"), styles["Normal"]))
        story.append(Spacer(1, 8))
    doc.build(story)
    return buf.getvalue()
