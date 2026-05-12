from __future__ import annotations

from pathlib import Path


def test_score_csv_rejects_non_csv(seeded_db):
    r = seeded_db.post(
        "/api/score-csv",
        files={"file": ("bad.txt", b"hello", "text/plain")},
    )
    assert r.status_code == 400


def test_score_csv_rejects_empty(seeded_db):
    r = seeded_db.post(
        "/api/score-csv",
        files={"file": ("empty.csv", b"", "text/csv")},
    )
    assert r.status_code == 400


def test_score_csv_end_to_end(seeded_db):
    raw = Path(__file__).resolve().parents[2] / "data" / "raw" / "mgnrega.csv"
    if not raw.exists():
        return  # skip silently if raw data absent on this machine
    with raw.open("rb") as f:
        r = seeded_db.post(
            "/api/score-csv",
            files={"file": ("mgnrega.csv", f, "text/csv")},
        )
    assert r.status_code == 200
    assert int(r.headers["x-rows-scored"]) > 0
    assert "risk_score" in r.text.splitlines()[0]
