from __future__ import annotations


def test_health(seeded_db):
    r = seeded_db.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert "model_version" in body


def test_list_schemes(seeded_db):
    r = seeded_db.get("/api/schemes")
    assert r.status_code == 200
    assert any(s["slug"] == "MGNREGA" for s in r.json())


def test_list_districts_paginated(seeded_db):
    r = seeded_db.get("/api/districts?per_page=1")
    assert r.status_code == 200
    body = r.json()
    assert body["per_page"] == 1
    assert body["total"] >= 2
    assert len(body["items"]) == 1


def test_get_district_detail_with_history(seeded_db):
    listing = seeded_db.get("/api/districts").json()
    d_id = next(d["id"] for d in listing["items"] if d["name"] == "BEED")
    r = seeded_db.get(f"/api/districts/{d_id}")
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "BEED"
    assert body["latest_score"]["risk_score"] == 78.0
    assert len(body["history"]) >= 1


def test_get_district_404(seeded_db):
    r = seeded_db.get("/api/districts/9999")
    assert r.status_code == 404


def test_score_response_includes_top_factors(seeded_db):
    """Regression: ``shap_json`` was stored in the DB but never deserialised
    into ``top_factors``, so the frontend's SHAP waterfall chart always
    rendered empty. Seed a row with a shap_json blob and confirm the API
    re-hydrates it into a sorted ShapFactor list."""
    from backend.db import SessionLocal
    from backend.models import District, Score, Scheme

    with SessionLocal() as db:
        scheme = db.query(Scheme).filter_by(slug="MGNREGA").one()
        district = db.query(District).filter_by(name="BEED").one()
        # Replace the seeded BEED score so it carries a shap_json payload.
        existing = (
            db.query(Score)
            .filter_by(scheme_id=scheme.id, district_id=district.id, year=2026)
            .one()
        )
        existing.shap_json = (
            '{"fund_zscore": 1.65, "district_fund_ratio": -1.61, "sudden_jump": 0.95}'
        )
        db.commit()

    r = seeded_db.get(f"/api/districts/{district.id}")
    assert r.status_code == 200
    factors = r.json()["latest_score"]["top_factors"]
    assert len(factors) == 3
    # Sorted by absolute contribution, so fund_zscore (1.65) must lead.
    assert factors[0]["feature"] == "fund_zscore"
    assert factors[0]["contribution"] == 1.65
    assert factors[1]["feature"] == "district_fund_ratio"
    assert factors[1]["contribution"] == -1.61
