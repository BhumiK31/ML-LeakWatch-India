from __future__ import annotations


def test_export_csv(seeded_db):
    r = seeded_db.get("/api/export/csv?scheme=MGNREGA&year=2026")
    assert r.status_code == 200
    lines = r.text.strip().splitlines()
    assert lines[0].startswith("scheme,year,state,district,risk_score")
    assert len(lines) >= 3  # header + 2 districts


def test_export_pdf(seeded_db):
    listing = seeded_db.get("/api/districts").json()["items"]
    d_id = next(d["id"] for d in listing if d["name"] == "BEED")
    r = seeded_db.get(f"/api/export/pdf/{d_id}")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF")
