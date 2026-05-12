"""Journalist mode — generate quote-ready story briefs (PDF + JSON payload)."""

from __future__ import annotations

import io
from dataclasses import dataclass, field
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from backend.models import District, Score, Scheme, State, YearlyData


@dataclass
class BriefPayload:
    district: str
    state: str
    scheme: str
    year: int | None
    headline: str
    quotes: list[str] = field(default_factory=list)
    peer_comparison: dict[str, float | None] = field(default_factory=dict)
    timeseries: list[dict[str, float | int | None]] = field(default_factory=list)
    reason: str | None = None
    risk_score: float | None = None
    band: str | None = None


def _pct_change(curr: float | None, prev: float | None) -> float | None:
    if curr is None or prev is None or prev == 0:
        return None
    return ((curr - prev) / prev) * 100.0


def build_brief_payload(
    db: Session,
    district_id: int,
    scheme_slug: str = "MGNREGA",
    year: int | None = None,
) -> BriefPayload | None:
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

    target_year = year
    if target_year is None and scores:
        target_year = scores[-1].year
    elif target_year is None and yearly:
        target_year = yearly[-1].year

    score_for_year = next((s for s in scores if s.year == target_year), None)
    yearly_for_year = next((y for y in yearly if y.year == target_year), None)
    yearly_prev = next(
        (y for y in yearly if target_year is not None and y.year == target_year - 1),
        None,
    )

    funds_change = _pct_change(
        yearly_for_year.funds if yearly_for_year else None,
        yearly_prev.funds if yearly_prev else None,
    )
    households_change = _pct_change(
        yearly_for_year.households_worked if yearly_for_year else None,
        yearly_prev.households_worked if yearly_prev else None,
    )

    quotes: list[str] = []
    headline = f"{district.name}, {district.state.name} — {scheme.slug} risk report"
    if score_for_year:
        headline = (
            f"{district.name} flagged {score_for_year.band.lower()} risk "
            f"({score_for_year.risk_score:.0f}/100) on {scheme.slug} for FY {score_for_year.year}"
        )
    if yearly_for_year and yearly_for_year.funds is not None and target_year is not None:
        quote = (
            f"In FY {target_year}, {district.name} ({district.state.name}) spent "
            f"₹{yearly_for_year.funds / 1e7:.2f} crore on {scheme.slug}"
        )
        if funds_change is not None:
            direction = "more" if funds_change >= 0 else "less"
            quote += f" — {abs(funds_change):.0f}% {direction} than the previous year"
        if households_change is not None:
            direction = "rose" if households_change >= 0 else "fell"
            quote += (
                f", while the number of households working {direction} by "
                f"{abs(households_change):.0f}%"
            )
        quote += "."
        quotes.append(quote)
    if score_for_year and score_for_year.reason:
        quotes.append(
            f"LeakWatch's model flagged this district because: {score_for_year.reason}"
        )

    timeseries = [
        {
            "year": y.year,
            "funds": float(y.funds) if y.funds is not None else None,
            "households_worked": int(y.households_worked) if y.households_worked else None,
        }
        for y in yearly
    ]

    peer = {
        "district_funds": float(yearly_for_year.funds) if yearly_for_year and yearly_for_year.funds else None,
        "yoy_funds_change_pct": funds_change,
        "yoy_households_change_pct": households_change,
    }

    return BriefPayload(
        district=district.name,
        state=district.state.name,
        scheme=scheme.slug,
        year=target_year,
        headline=headline,
        quotes=quotes,
        peer_comparison=peer,
        timeseries=timeseries,
        reason=score_for_year.reason if score_for_year else None,
        risk_score=score_for_year.risk_score if score_for_year else None,
        band=score_for_year.band if score_for_year else None,
    )


def render_brief_pdf(brief: BriefPayload) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        title=f"LeakWatch Story Brief — {brief.district}",
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
    )
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph("LEAKWATCH · STORY BRIEF", styles["Heading4"]))
    story.append(Paragraph(brief.headline, styles["Title"]))
    story.append(
        Paragraph(
            f"{brief.state} · {brief.scheme} · "
            f"Generated {datetime.now(timezone.utc).strftime('%d %b %Y')}",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 14))

    if brief.risk_score is not None:
        story.append(
            Paragraph(
                f"<b>Headline stat:</b> Risk score "
                f"<b>{brief.risk_score:.0f}/100</b> ({brief.band})",
                styles["Heading3"],
            )
        )
        story.append(Spacer(1, 8))

    if brief.quotes:
        story.append(Paragraph("Quote-ready statistics", styles["Heading2"]))
        for q in brief.quotes:
            story.append(Paragraph(f"&ldquo;{q}&rdquo;", styles["Italic"]))
            story.append(Spacer(1, 6))
        story.append(Spacer(1, 6))

    if brief.timeseries:
        story.append(Paragraph("Time series", styles["Heading2"]))
        rows = [["Year", "Funds (₹)", "Households worked"]]
        for p in brief.timeseries:
            rows.append(
                [
                    p["year"],
                    f"{p['funds']:,.0f}" if p["funds"] is not None else "—",
                    f"{p['households_worked']:,}" if p["households_worked"] is not None else "—",
                ]
            )
        t = Table(rows, hAlign="LEFT")
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
                    ("FONTSIZE", (0, 0), (-1, -1), 9),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(t)
        story.append(Spacer(1, 12))

    if brief.reason:
        story.append(Paragraph("Why this district was flagged", styles["Heading2"]))
        story.append(Paragraph(brief.reason, styles["Normal"]))
        story.append(Spacer(1, 12))

    story.append(
        Paragraph(
            "<i>Source: LeakWatch — civic-tech anomaly detection on Indian welfare schemes. "
            "Use with attribution. Methodology at /methodology.</i>",
            styles["Normal"],
        )
    )

    doc.build(story)
    return buf.getvalue()
