import type {
  Benchmark,
  ComparePayload,
  DistrictDetail,
  DistrictList,
  DriftReport,
  HealthOut,
  Hotspot,
  LeaderboardEntry,
  MethodologyResponse,
  MetricsResponse,
  MultiSchemeOut,
  RTILetter,
  Scheme,
  ScoreCsvResult,
  ScoreFilterResponse,
  Snapshot,
  StateOut,
  StoryBrief,
  TimeseriesResponse,
} from "./api-types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type FetchOpts = RequestInit & { token?: string | null; revalidate?: number };

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, opts: FetchOpts = {}): Promise<T> {
  const { token, revalidate, headers, ...rest } = opts;
  const h = new Headers(headers);
  h.set("accept", "application/json");
  if (token) h.set("authorization", `Bearer ${token}`);
  if (rest.body && !(rest.body instanceof FormData) && !h.has("content-type")) {
    h.set("content-type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: h,
    next: revalidate !== undefined ? { revalidate } : undefined,
  });

  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {}
    throw new ApiError(res.status, body, `${res.status} ${res.statusText}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthOut>("/api/health", { revalidate: 60 }),

  schemes: () => request<Scheme[]>("/api/schemes", { revalidate: 3600 }),
  scheme: (slug: string) =>
    request<Scheme>(`/api/schemes/${slug}`, { revalidate: 3600 }),

  states: () => request<StateOut[]>("/api/states", { revalidate: 3600 }),

  districts: (params: { state?: string; page?: number; per_page?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.state) q.set("state", params.state);
    if (params.page) q.set("page", String(params.page));
    if (params.per_page) q.set("per_page", String(params.per_page));
    const qs = q.toString();
    return request<DistrictList>(`/api/districts${qs ? `?${qs}` : ""}`, {
      revalidate: 3600,
    });
  },

  district: (id: number | string) =>
    request<DistrictDetail>(`/api/districts/${id}`, { revalidate: 3600 }),

  scores: (params: {
    scheme?: string;
    year?: number;
    state?: string;
    min_risk?: number;
    limit?: number;
  } = {}) => {
    const q = new URLSearchParams();
    if (params.scheme) q.set("scheme", params.scheme);
    if (params.year !== undefined) q.set("year", String(params.year));
    if (params.state) q.set("state", params.state);
    if (params.min_risk !== undefined) q.set("min_risk", String(params.min_risk));
    if (params.limit) q.set("limit", String(params.limit));
    const qs = q.toString();
    return request<ScoreFilterResponse>(`/api/scores${qs ? `?${qs}` : ""}`, {
      revalidate: 3600,
    });
  },

  leaderboard: (params: {
    scheme?: string;
    year?: number;
    state?: string;
    min_risk?: number;
    limit?: number;
  } = {}) => {
    const q = new URLSearchParams();
    if (params.scheme) q.set("scheme", params.scheme);
    if (params.year !== undefined) q.set("year", String(params.year));
    if (params.state) q.set("state", params.state);
    if (params.min_risk !== undefined) q.set("min_risk", String(params.min_risk));
    if (params.limit) q.set("limit", String(params.limit));
    const qs = q.toString();
    return request<LeaderboardEntry[]>(`/api/leaderboard${qs ? `?${qs}` : ""}`, {
      revalidate: 3600,
    });
  },

  timeseries: (districtId: number | string, scheme = "MGNREGA") =>
    request<TimeseriesResponse>(
      `/api/timeseries/${districtId}?scheme=${scheme}`,
      { revalidate: 3600 }
    ),

  compare: (a: number | string, b: number | string, scheme = "MGNREGA") =>
    request<ComparePayload>(
      `/api/compare?d1=${a}&d2=${b}&scheme=${scheme}`,
      { revalidate: 3600 }
    ),

  methodology: () =>
    request<MethodologyResponse>("/api/methodology", { revalidate: 3600 }),

  metrics: () =>
    request<MetricsResponse>("/api/methodology/metrics", { revalidate: 600 }),

  drift: (scheme = "MGNREGA", threshold = 1.0) =>
    request<DriftReport>(
      `/api/methodology/drift?scheme=${scheme}&threshold=${threshold}`,
      { revalidate: 600 }
    ),

  uploadCsv: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<ScoreCsvResult>("/api/upload", {
      method: "POST",
      body: fd,
    });
  },

  brief: (districtId: number | string, opts: { scheme?: string; year?: number } = {}) => {
    const q = new URLSearchParams();
    if (opts.scheme) q.set("scheme", opts.scheme);
    if (opts.year !== undefined) q.set("year", String(opts.year));
    const qs = q.toString();
    return request<StoryBrief>(`/api/brief/${districtId}${qs ? `?${qs}` : ""}`, {
      revalidate: 600,
    });
  },

  rti: (
    districtId: number | string,
    opts: { scheme?: string; year?: number; name?: string; address?: string } = {}
  ) => {
    const q = new URLSearchParams();
    if (opts.scheme) q.set("scheme", opts.scheme);
    if (opts.year !== undefined) q.set("year", String(opts.year));
    if (opts.name) q.set("name", opts.name);
    if (opts.address) q.set("address", opts.address);
    const qs = q.toString();
    return request<RTILetter>(`/api/rti/${districtId}${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    });
  },

  benchmarks: (districtId: number | string, scheme = "MGNREGA") =>
    request<Benchmark[]>(`/api/benchmarks/${districtId}?scheme=${scheme}`, {
      revalidate: 3600,
    }),

  hotspots: () =>
    request<Hotspot[]>(`/api/hotspots`, { revalidate: 3600 }),

  multiScheme: (districtId: number | string) =>
    request<MultiSchemeOut>(`/api/districts/${districtId}/all-schemes`, {
      revalidate: 3600,
    }),

  createSnapshot: (districtId: number, year?: number) =>
    request<Snapshot>(`/api/snapshots`, {
      method: "POST",
      body: JSON.stringify({ district_id: districtId, year }),
    }),

  snapshot: (slug: string) =>
    request<Snapshot>(`/api/snapshots/${slug}`, { revalidate: 3600 }),
};

export { API_BASE };
