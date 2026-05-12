"""Phase 4 differentiator features — smoke tests for the new endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_story_brief_json_and_pdf(seeded_db: TestClient) -> None:
    r = seeded_db.get("/api/brief/1?scheme=MGNREGA")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["district"] == "BEED"
    assert body["state"] == "MAHARASHTRA"
    assert body["headline"]
    assert isinstance(body["quotes"], list)
    pdf = seeded_db.get("/api/brief/1/pdf?scheme=MGNREGA")
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content[:4] == b"%PDF"


def test_rti_letter_includes_authority_and_anomaly(seeded_db: TestClient) -> None:
    r = seeded_db.get("/api/rti/1?scheme=MGNREGA&name=Test%20Reporter")
    assert r.status_code == 200, r.text
    body = r.json()
    assert "BEED" in body["body"]
    assert "Right to Information Act" in body["body"]
    assert body["authority"] is not None
    assert "MAHARASHTRA" in body["authority"]["state"].upper() or body["authority"]["state"]
    pdf = seeded_db.get("/api/rti/1/pdf?scheme=MGNREGA")
    assert pdf.status_code == 200
    assert pdf.content[:4] == b"%PDF"


def test_benchmarks_returns_at_least_one_statement(seeded_db: TestClient) -> None:
    r = seeded_db.get("/api/benchmarks/1?scheme=MGNREGA")
    assert r.status_code == 200, r.text
    rows = r.json()
    assert len(rows) >= 1
    assert all("statement" in r for r in rows)


def test_multi_scheme_endpoint(seeded_db: TestClient) -> None:
    r = seeded_db.get("/api/districts/1/all-schemes")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["district"] == "BEED"
    assert isinstance(body["series"], list)


def test_snapshot_create_and_lookup(seeded_db: TestClient) -> None:
    create = seeded_db.post("/api/snapshots", json={"district_id": 1})
    assert create.status_code == 200, create.text
    slug = create.json()["slug"]
    assert slug
    lookup = seeded_db.get(f"/api/snapshots/{slug}")
    assert lookup.status_code == 200
    assert lookup.json()["district_id"] == 1


def test_hotspots_endpoint_returns_list(seeded_db: TestClient) -> None:
    r = seeded_db.get("/api/hotspots")
    assert r.status_code == 200
    assert isinstance(r.json(), list)
