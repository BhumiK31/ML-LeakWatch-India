from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

Band = Literal["Low", "Moderate", "High", "Critical"]


class SchemeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    name: str
    description: str | None = None
    active: bool


class StateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    geometry: dict | None = None


class ShapFactor(BaseModel):
    feature: str
    value: float
    contribution: float


class ScoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    year: int
    risk_score: float
    band: str
    reason: str | None = None
    top_factors: list[ShapFactor] = Field(default_factory=list)
    model_version: str
    computed_at: datetime | None = None


class DistrictSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    state: str
    population: int | None = None
    latest_score: ScoreOut | None = None


class DistrictDetail(DistrictSummary):
    geometry: dict | None = None
    history: list[ScoreOut] = Field(default_factory=list)


class DistrictList(BaseModel):
    total: int
    page: int
    per_page: int
    items: list[DistrictSummary]


class ScoreRow(BaseModel):
    district_id: int
    district: str
    state: str
    year: int
    scheme: str
    risk_score: float
    band: str
    reason: str | None = None
    model_version: str


class ScoreFilterResponse(BaseModel):
    total: int
    items: list[ScoreRow]


class LeaderboardEntry(ScoreRow):
    rank: int


class TimeseriesPoint(BaseModel):
    year: int
    funds: float | None = None
    households_worked: int | None = None
    risk_score: float | None = None
    band: str | None = None


class TimeseriesResponse(BaseModel):
    district_id: int
    district: str
    state: str
    scheme: str
    points: list[TimeseriesPoint]


class ComparePayload(BaseModel):
    scheme: str
    left: TimeseriesResponse
    right: TimeseriesResponse


class MethodologyResponse(BaseModel):
    model_version: str
    feature_columns: list[str]
    score_bands: list[dict[str, Any]]
    ensemble_weights: dict[str, float]


class ScoreCsvResult(BaseModel):
    rows_scored: int
    dataset_id: int
    download_url: str


class OutcomeLabelIn(BaseModel):
    score_id: int
    confirmed_anomalous: bool
    source_url: str | None = Field(default=None, max_length=512)
    source_label: str | None = Field(default=None, max_length=64)
    notes: str | None = Field(default=None, max_length=2000)


class OutcomeLabelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    score_id: int
    confirmed_anomalous: bool
    source_url: str | None = None
    source_label: str | None = None
    notes: str | None = None
    tagged_at: datetime


class PrecisionAtK(BaseModel):
    scheme: str
    year: int | None = None
    k: int
    labelled: int
    confirmed: int
    precision: float | None  # null when labelled == 0


class MetricsResponse(BaseModel):
    model_version: str
    precision: list[PrecisionAtK]
    drift: dict[str, Any] | None = None
    generated_at: datetime


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    status: str
    created_at: datetime
    finished_at: datetime | None = None
    result: str | None = None


class RetrainRequest(BaseModel):
    scheme: str = "MGNREGA"


class IngestRequest(BaseModel):
    scheme: str = "MGNREGA"
    source_url: str | None = None


class HealthOut(BaseModel):
    status: Literal["ok"] = "ok"
    environment: str
    model_version: str


class StoryBriefOut(BaseModel):
    district: str
    state: str
    scheme: str
    year: int | None
    headline: str
    quotes: list[str]
    peer_comparison: dict[str, float | None]
    timeseries: list[dict[str, float | int | None]]
    reason: str | None = None
    risk_score: float | None = None
    band: str | None = None


class RTIAuthorityOut(BaseModel):
    state: str
    designation: str
    address: str
    email: str | None = None


class RTILetterOut(BaseModel):
    title: str
    body: str
    authority: RTIAuthorityOut | None
    district: str
    state: str
    scheme: str
    year: int | None


class BenchmarkOut(BaseModel):
    label: str
    value: float | None
    percentile: float | None
    statement: str


class HotspotOut(BaseModel):
    cluster_id: int
    centroid_lat: float
    centroid_lon: float
    avg_risk: float
    radius_km: float
    member_district_ids: list[int]
    computed_at: datetime


class SnapshotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    slug: str
    district_id: int
    year: int | None
    title: str
    risk_score: float | None
    band: str | None
    created_at: datetime


class SnapshotCreateIn(BaseModel):
    district_id: int
    year: int | None = None


class MultiSchemeSeries(BaseModel):
    scheme: str
    points: list[TimeseriesPoint]


class MultiSchemeOut(BaseModel):
    district_id: int
    district: str
    state: str
    combined_risk: float | None
    series: list[MultiSchemeSeries]
