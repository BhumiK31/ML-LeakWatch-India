"""Audit-ready PDF reports. Uses reportlab (pure-Python, no system deps)."""

from __future__ import annotations

import io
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

from backend.models import District, Score, State, YearlyData


def render_district_pdf(
    district: District,
    state: State,
    scheme_name: str,
    scores: list[Score],
    yearly: list[YearlyData],
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title=f"LeakWatch — {district.name}")
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph(f"LeakWatch Audit Report — {district.name}", styles["Title"]))
    story.append(Paragraph(f"State: {state.name}  •  Scheme: {scheme_name}", styles["Normal"]))
    story.append(
        Paragraph(
            f"Generated: {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 14))

    if scores:
        latest = max(scores, key=lambda s: s.year)
        story.append(Paragraph("Latest score", styles["Heading2"]))
        story.append(
            Paragraph(
                f"Year {latest.year} — risk {latest.risk_score:.0f} ({latest.band})<br/>"
                f"Model version: {latest.model_version}",
                styles["Normal"],
            )
        )
        if latest.reason:
            story.append(Paragraph(f"Reason: {latest.reason}", styles["Normal"]))
        story.append(Spacer(1, 12))

    if scores:
        story.append(Paragraph("Score history", styles["Heading2"]))
        rows = [["Year", "Risk score", "Band", "Reason"]]
        for s in sorted(scores, key=lambda s: s.year):
            rows.append([s.year, f"{s.risk_score:.0f}", s.band, s.reason or ""])
        t = Table(rows, hAlign="LEFT")
        t.setStyle(_table_style())
        story.append(t)
        story.append(Spacer(1, 12))

    if yearly:
        story.append(Paragraph("Yearly funds & households", styles["Heading2"]))
        rows = [["Year", "Funds", "Households worked"]]
        for y in sorted(yearly, key=lambda y: y.year):
            rows.append(
                [
                    y.year,
                    f"{y.funds:,.0f}" if y.funds else "—",
                    f"{y.households_worked:,}" if y.households_worked else "—",
                ]
            )
        t = Table(rows, hAlign="LEFT")
        t.setStyle(_table_style())
        story.append(t)

    doc.build(story)
    return buf.getvalue()


def _table_style() -> TableStyle:
    return TableStyle(
        [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1f2937")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]
    )
