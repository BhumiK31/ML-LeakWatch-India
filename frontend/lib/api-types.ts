// Types mirrored from backend/schemas.py.
// In a full pipeline these would be generated via openapi-typescript against
// backend's /openapi.json — kept hand-typed here to avoid build-time coupling.

export type Band = "Low" | "Moderate" | "High" | "Critical";

export interface ShapFactor {
  feature: string;
  value: number;
  contribution: number;
}

export interface ScoreOut {
  year: number;
  risk_score: number;
  band: string;
  reason: string | null;
  top_factors: ShapFactor[];
  model_version: string;
  computed_at: string | null;
}

export interface DistrictSummary {
  id: number;
  name: string;
  state: string;
  population: number | null;
  latest_score: ScoreOut | null;
}

export interface DistrictDetail extends DistrictSummary {
  geometry: GeoJSON.Geometry | null;
  history: ScoreOut[];
}

export interface DistrictList {
  total: number;
  page: number;
  per_page: number;
  items: DistrictSummary[];
}

export interface ScoreRow {
  district_id: number;
  district: string;
  state: string;
  year: number;
  scheme: string;
  risk_score: number;
  band: string;
  reason: string | null;
  model_version: string;
}

export interface ScoreFilterResponse {
  total: number;
  items: ScoreRow[];
}

export interface LeaderboardEntry extends ScoreRow {
  rank: number;
}

export interface TimeseriesPoint {
  year: number;
  funds: number | null;
  households_worked: number | null;
  risk_score: number | null;
  band: string | null;
}

export interface TimeseriesResponse {
  district_id: number;
  district: string;
  state: string;
  scheme: string;
  points: TimeseriesPoint[];
}

export interface ComparePayload {
  scheme: string;
  left: TimeseriesResponse;
  right: TimeseriesResponse;
}

export interface MethodologyResponse {
  model_version: string;
  feature_columns: string[];
  score_bands: Array<Record<string, unknown>>;
  ensemble_weights: Record<string, number>;
}

export interface Scheme {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  active: boolean;
}

export interface StateOut {
  id: number;
  code: string;
  name: string;
  geometry: GeoJSON.Geometry | null;
}

export interface ScoreCsvResult {
  rows_scored: number;
  dataset_id: number;
  download_url: string;
}

export interface HealthOut {
  status: "ok";
  environment: string;
  model_version: string;
}

export interface StoryBrief {
  district: string;
  state: string;
  scheme: string;
  year: number | null;
  headline: string;
  quotes: string[];
  peer_comparison: Record<string, number | null>;
  timeseries: Array<Record<string, number | null>>;
  reason: string | null;
  risk_score: number | null;
  band: string | null;
}

export interface RTIAuthority {
  state: string;
  designation: string;
  address: string;
  email: string | null;
}

export interface RTILetter {
  title: string;
  body: string;
  authority: RTIAuthority | null;
  district: string;
  state: string;
  scheme: string;
  year: number | null;
}

export interface Benchmark {
  label: string;
  value: number | null;
  percentile: number | null;
  statement: string;
}

export interface Hotspot {
  cluster_id: number;
  centroid_lat: number;
  centroid_lon: number;
  avg_risk: number;
  radius_km: number;
  member_district_ids: number[];
  computed_at: string;
}

export interface Snapshot {
  id: number;
  slug: string;
  district_id: number;
  year: number | null;
  title: string;
  risk_score: number | null;
  band: string | null;
  created_at: string;
}

export interface MultiSchemeSeries {
  scheme: string;
  points: TimeseriesPoint[];
}

export interface MultiSchemeOut {
  district_id: number;
  district: string;
  state: string;
  combined_risk: number | null;
  series: MultiSchemeSeries[];
}

export interface PrecisionAtK {
  scheme: string;
  year: number | null;
  k: number;
  labelled: number;
  confirmed: number;
  precision: number | null;
}

export interface DriftReport {
  scheme: string;
  model_version: string;
  threshold: number;
  kl_per_feature: Record<string, number>;
  breaches: string[];
}

export interface MetricsResponse {
  model_version: string;
  precision: PrecisionAtK[];
  drift: DriftReport | null;
  generated_at: string;
}

