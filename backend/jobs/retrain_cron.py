"""Quarterly retrain cron — invoke via ``python -m backend.jobs.retrain_cron``.

Runs ``ml.train`` for every active scheme in the DB, then re-scores and
invalidates the cache. Intended to fire on the first Monday of each fiscal
quarter (Jan / Apr / Jul / Oct). Wire to GitHub Actions / Render cron /
Fly scheduled machine.

See ``docs/runbook-retrain.md`` for the full operational procedure.
"""

from __future__ import annotations

import argparse
import json
import logging
import subprocess
import sys

from sqlalchemy import select

from backend.db import SessionLocal
from backend.models import Scheme
from backend.services import cache
from backend.services.scorer import reload_artifact
from ml.config import SCHEME_LIST

logger = logging.getLogger("retrain_cron")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

RETRAIN_TIMEOUT_SECONDS = 60 * 30


def _active_schemes(restrict_to: list[str] | None = None) -> list[str]:
    with SessionLocal() as db:
        rows = db.scalars(select(Scheme).where(Scheme.active == True)).all()  # noqa: E712
        slugs = [r.slug.upper() for r in rows]
    candidates = slugs or SCHEME_LIST
    if restrict_to:
        wanted = {s.upper() for s in restrict_to}
        return [s for s in candidates if s in wanted]
    return candidates


def retrain_one(scheme: str) -> dict:
    logger.info("Retraining scheme=%s", scheme)
    proc = subprocess.run(
        [sys.executable, "-m", "ml.train", "--scheme", scheme],
        capture_output=True,
        text=True,
        timeout=RETRAIN_TIMEOUT_SECONDS,
    )
    ok = proc.returncode == 0
    if ok:
        try:
            reload_artifact(scheme)
        except Exception as exc:  # noqa: BLE001
            logger.warning("reload_artifact failed for %s: %s", scheme, exc)
    return {
        "scheme": scheme,
        "ok": ok,
        "returncode": proc.returncode,
        "stderr_tail": proc.stderr[-400:] if proc.stderr else "",
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--scheme",
        action="append",
        help="Restrict to given scheme(s). Repeat to pass multiple. Defaults to all active.",
    )
    args = parser.parse_args()

    schemes = _active_schemes(args.scheme)
    results = [retrain_one(s) for s in schemes]
    cache.invalidate()

    summary = {"ran": len(results), "ok": sum(1 for r in results if r["ok"]), "results": results}
    sys.stdout.write(json.dumps(summary, indent=2) + "\n")
    return 0 if all(r["ok"] for r in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
