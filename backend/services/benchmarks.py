"""Benchmarks & percentiles — context for risk scores and per-household spend."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from backend.models import District, Score, Scheme, YearlyData


@dataclass
class Benchmark:
    label: str
    value: float | None
    percentile: float | None
    statement: str


def _percentile(values: list[float], target: float) -> float:
    if not values:
        return 0.0
    below = sum(1 for v in values if v <= target)
    return (below / len(values)) * 100.0


def benchmarks_for_district(
    db: Session, district_id: int, scheme_slug: str = "MGNREGA"
) -> list[Benchmark]:
    district = db.get(District, district_id)
    if not district:
        return []
    scheme = db.query(Scheme).filter_by(slug=scheme_slug.upper()).one_or_none()
    if not scheme:
        return []

    latest_score = (
        db.query(Score)
        .filter(Score.district_id == district_id, Score.scheme_id == scheme.id)
        .order_by(Score.year.desc())
        .first()
    )
    latest_yearly = (
        db.query(YearlyData)
        .filter(YearlyData.district_id == district_id, YearlyData.scheme_id == scheme.id)
        .order_by(YearlyData.year.desc())
        .first()
    )

    out: list[Benchmark] = []

    if latest_score:
        all_scores = [
            float(s.risk_score)
            for s in db.query(Score)
            .filter(Score.scheme_id == scheme.id, Score.year == latest_score.year)
            .all()
        ]
        pct = _percentile(all_scores, float(latest_score.risk_score))
        # rank_position = number of districts with strictly higher risk; 1 = highest.
        target = float(latest_score.risk_score)
        higher = sum(1 for v in all_scores if v > target)
        rank_position = higher + 1
        n_total = len(all_scores) or 1
        # "top X%" should be the share of districts with risk >= this one.
        top_pct = max(1.0, round((higher + 1) / n_total * 100))
        out.append(
            Benchmark(
                label=f"Risk score (FY {latest_score.year})",
                value=float(latest_score.risk_score),
                percentile=pct,
                statement=(
                    f"A score of {target:.0f} ranks {district.name} #{rank_position} "
                    f"of {n_total} {scheme.slug} districts in FY {latest_score.year} "
                    f"(top {top_pct:.0f}%)."
                ),
            )
        )

    if latest_yearly and latest_yearly.funds and district.population:
        per_hh = latest_yearly.funds / max(district.population, 1)
        peers = []
        peer_rows = (
            db.query(YearlyData, District)
            .join(District, District.id == YearlyData.district_id)
            .filter(
                YearlyData.scheme_id == scheme.id,
                YearlyData.year == latest_yearly.year,
                YearlyData.funds.isnot(None),
                District.population.isnot(None),
            )
            .all()
        )
        for y, d in peer_rows:
            if d.population and y.funds and d.population > 0:
                peers.append(y.funds / d.population)
        pct = _percentile(peers, per_hh) if peers else None
        out.append(
            Benchmark(
                label=f"Per-capita spend (FY {latest_yearly.year})",
                value=per_hh,
                percentile=pct,
                statement=(
                    f"Per-capita {scheme.slug} spend in {district.name} is ₹{per_hh:,.0f}, "
                    f"in the {pct:.0f}th percentile nationally."
                    if pct is not None
                    else f"Per-capita {scheme.slug} spend in {district.name} is ₹{per_hh:,.0f}."
                ),
            )
        )

    if latest_yearly and latest_yearly.funds and district.population:
        target_pop = district.population
        candidates = [
            (y, d)
            for y, d in db.query(YearlyData, District)
            .join(District, District.id == YearlyData.district_id)
            .filter(
                YearlyData.scheme_id == scheme.id,
                YearlyData.year == latest_yearly.year,
                YearlyData.funds.isnot(None),
                District.population.isnot(None),
                District.id != district_id,
            )
            .all()
            if d.population
            and 0.7 * target_pop <= d.population <= 1.3 * target_pop
        ]
        if candidates:
            avg_funds = sum(float(y.funds) for y, _ in candidates) / len(candidates)
            ratio = float(latest_yearly.funds) / avg_funds if avg_funds else None
            if ratio is not None:
                comparator = "more" if ratio >= 1 else "less"
                out.append(
                    Benchmark(
                        label="Similar-population peers",
                        value=ratio,
                        percentile=None,
                        statement=(
                            f"Among {len(candidates)} districts of similar population, "
                            f"{district.name} spends {ratio:.1f}× {comparator} on {scheme.slug}."
                        ),
                    )
                )

    return out
