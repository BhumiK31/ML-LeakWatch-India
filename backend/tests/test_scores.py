from __future__ import annotations


def test_scores_filter_by_year(seeded_db):
    r = seeded_db.get("/api/scores?scheme=MGNREGA&year=2026")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 2
    assert body["items"][0]["risk_score"] >= body["items"][-1]["risk_score"]


def test_scores_min_risk(seeded_db):
    r = seeded_db.get("/api/scores?scheme=MGNREGA&min_risk=60")
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 1
    assert items[0]["band"] == "High"


def test_leaderboard_ranks_descending(seeded_db):
    r = seeded_db.get("/api/leaderboard?n=10")
    assert r.status_code == 200
    rows = r.json()
    assert rows[0]["rank"] == 1
    assert rows[0]["risk_score"] >= rows[-1]["risk_score"]


def test_timeseries_merges_yearly_and_scores(seeded_db):
    listing = seeded_db.get("/api/districts").json()
    d_id = next(d["id"] for d in listing["items"] if d["name"] == "BEED")
    r = seeded_db.get(f"/api/timeseries/{d_id}?scheme=MGNREGA")
    assert r.status_code == 200
    body = r.json()
    assert body["district"] == "BEED"
    years = [p["year"] for p in body["points"]]
    assert years == sorted(years)
    # 2026 point must carry both funds and risk_score
    p_2026 = next(p for p in body["points"] if p["year"] == 2026)
    assert p_2026["funds"] is not None
    assert p_2026["risk_score"] == 78.0


def test_compare_two_districts(seeded_db):
    listing = seeded_db.get("/api/districts").json()["items"]
    d1 = next(d["id"] for d in listing if d["name"] == "BEED")
    d2 = next(d["id"] for d in listing if d["name"] == "PUNE")
    r = seeded_db.get(f"/api/compare?d1={d1}&d2={d2}&scheme=MGNREGA")
    assert r.status_code == 200
    body = r.json()
    assert body["left"]["district"] == "BEED"
    assert body["right"]["district"] == "PUNE"


def test_methodology(seeded_db):
    r = seeded_db.get("/api/methodology")
    assert r.status_code == 200
    body = r.json()
    assert "fund_per_household" in body["feature_columns"]
    assert body["score_bands"]
