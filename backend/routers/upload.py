from __future__ import annotations

import io
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.db import SessionLocal, get_db
from backend.models import UploadedDataset
from backend.schemas import ScoreCsvResult
from backend.services.scorer import score_uploaded_csv

router = APIRouter(prefix="/api", tags=["upload"])
_settings = get_settings()


def _run_score_job(dataset_id: int, data: bytes, scheme: str) -> None:
    with SessionLocal() as db:
        ds = db.get(UploadedDataset, dataset_id)
        if not ds:
            return
        try:
            scored = score_uploaded_csv(data, scheme=scheme)
            buf = io.StringIO()
            scored.to_csv(buf, index=False)
            ds.status = "done"
            ds.row_count = len(scored)
            ds.result_path = None
            ds.error = None
            db.commit()
        except Exception as exc:  # noqa: BLE001
            ds.status = "failed"
            ds.error = str(exc)[:2000]
            db.commit()


@router.post("/score-csv")
async def score_csv(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    scheme: str = "MGNREGA",
    db: Session = Depends(get_db),
) -> StreamingResponse:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Only .csv files accepted")
    data = await file.read()
    if len(data) > _settings.upload_max_bytes:
        raise HTTPException(413, f"File exceeds {_settings.upload_max_bytes} bytes")
    if not data:
        raise HTTPException(400, "Empty file")

    ds = UploadedDataset(
        filename=file.filename,
        status="processing",
        uploaded_at=datetime.now(timezone.utc),
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)

    try:
        scored = score_uploaded_csv(data, scheme=scheme)
    except ValueError as exc:
        ds.status = "failed"
        ds.error = str(exc)[:2000]
        db.commit()
        raise HTTPException(400, f"Scoring failed: {exc}") from exc

    ds.status = "done"
    ds.row_count = len(scored)
    db.commit()

    buf = io.StringIO()
    scored.to_csv(buf, index=False)
    buf.seek(0)
    headers = {
        "content-disposition": f'attachment; filename="scored-{ds.id}.csv"',
        "x-dataset-id": str(ds.id),
        "x-rows-scored": str(len(scored)),
    }
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv", headers=headers)


@router.get("/uploads/{dataset_id}", response_model=ScoreCsvResult)
def upload_status(dataset_id: int, db: Session = Depends(get_db)) -> ScoreCsvResult:
    ds = db.get(UploadedDataset, dataset_id)
    if not ds:
        raise HTTPException(404, "Dataset not found")
    return ScoreCsvResult(
        rows_scored=ds.row_count or 0,
        dataset_id=ds.id,
        download_url=f"/api/uploads/{ds.id}/download",
    )
