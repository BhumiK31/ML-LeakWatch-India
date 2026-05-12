# Phase 4 — Differentiators

**Duration:** 5 days (Days 17–21)
**Goal:** Features that turn LeakWatch from "yet another dashboard" into a tool journalists, activists, and researchers actively reach for.

## Why this phase matters

Phases 0–3 build a functional product. Phase 4 builds the **reasons people come back**. Each feature here solves a concrete workflow problem the core audience has today.

## 4.1 Journalist Mode

**Problem:** Journalists want charts and quotes they can drop into a story, not JSON.

**Solution:** A one-click "Generate Story Brief" on any district page that produces:
- A branded PDF (1–2 pages) with headline stat, time-series chart, peer comparison, plain-English reason
- A copy-paste snippet of "quote-ready" statistics ("In FY 2024, District X spent ₹42 crore — 340% more than the previous year, while the number of households working fell by 12%.")
- Embeddable chart as PNG/SVG with LeakWatch attribution watermark

**Files:**
- `backend/services/story_brief.py` — renders PDF + JSON payload
- `frontend/components/district/StoryBriefButton.tsx`
- Shareable link `/brief/[district_id]?year=2024` for editors to preview before download

**Acceptance:** A reporter unfamiliar with the product can go from district page → finished PDF in under 10 seconds.

## 4.2 RTI Helper

**Problem:** Flagging a district is cheap. Actually getting records about it requires filing an RTI (Right to Information Act) request — tedious, hard to word correctly.

**Solution:** Auto-generate a pre-filled RTI request letter for any flagged district.
- Template includes: district name, scheme, year, specific anomaly ("funds rose 340% YoY"), targeted questions ("provide work-order register, muster rolls, and payment vouchers for FY 2024")
- Target authority auto-selected (state nodal officer address from a lookup table)
- Output: PDF + `.docx` + raw text
- Optional: prefill user's name/address if logged in

**Files:**
- `data/external/rti_authorities.csv` — state → authority mapping
- `backend/services/rti.py`
- `frontend/app/district/[id]/rti/page.tsx`
- `frontend/components/rti/RTITemplate.tsx`

**Acceptance:** User clicks "Help me file an RTI" on a flagged district → gets a downloadable letter ready to print, sign, and post.

## 4.3 Public API + Developer Portal

**Problem:** Researchers and other civic-tech projects want programmatic access.

**Solution:** A read-only public API tier with key-based access.
- Endpoints: `/public/v1/scores`, `/public/v1/districts`, `/public/v1/timeseries`
- Rate limits: 1,000 req/day free, 10,000 req/day verified (email verify)
- OpenAPI spec at `/public/v1/docs`
- Developer portal `/developers` — sign up, manage keys, see usage
- Terms: attribution required, no redistribution of raw personally-identifying data

**Files:**
- `backend/routers/public.py`
- `backend/middleware/api_key.py`
- `frontend/app/developers/page.tsx`
- `frontend/app/developers/keys/page.tsx`

**Acceptance:** A curl with `X-API-Key` header returns scored JSON. Revoking a key in the UI blocks further calls within 60s.

## 4.4 Alert Subscriptions

**Problem:** People don't want to check a dashboard daily.

**Solution:** Email alerts when risk scores cross thresholds.
- UI: "Notify me when any district in Kerala rises above 70" or "Notify me when district X changes band"
- Delivery: daily digest (default) or real-time on next retrain
- Unsubscribe one-click

**Files:**
- `backend/models.py` → `alert_subscriptions` table (already in Phase 2 schema)
- `backend/services/alerts.py` — filter evaluation + email templates
- `backend/jobs/alerts_cron.py` — runs hourly
- Email via **Resend** or **SendGrid**
- `frontend/app/alerts/page.tsx` — manage subscriptions

**Acceptance:** Subscribing to "Maharashtra districts, risk > 70" delivers a correctly-filtered email within 1 hour of a matching score.

## 4.5 Community Annotations

**Problem:** The model is a starting point. Local journalists often know context the data doesn't.

**Solution:** Logged-in users can leave annotations on district pages — "This spike was the 2023 flood relief, not a leak" or "See The Hindu article dated X."
- Moderated queue (admin approves before public)
- Linkable, upvote-able
- Attribution: display name + date, optionally link to user's profile

**Files:**
- `backend/models.py` → `annotations` table (already in Phase 2 schema)
- `backend/routers/annotations.py`
- `frontend/components/district/AnnotationThread.tsx`
- Admin moderation queue `/admin/annotations`

**Acceptance:** Leaving a note shows "pending review" to the author; after admin approval it appears publicly. Spam/abusive notes can be removed in one click.

## 4.6 Benchmarks & Percentiles

**Problem:** A risk score of 72 needs context — is that bad?

**Solution:** On every district page show:
- "This district's per-household spend is in the **97th percentile** nationally"
- "Score of 72 puts it in the **top 3%** of flagged districts in FY 2024"
- "Among districts with similar population, this one spends 2.4× more"

**Files:**
- `backend/services/benchmarks.py` — precomputed percentile tables
- `frontend/components/district/BenchmarkCard.tsx`

**Acceptance:** Every drill-down page shows at least 3 percentile statements.

## 4.7 Multi-scheme Comparison

**Problem:** A district might look fine on MGNREGA but anomalous across PM-KISAN and PDS combined. Leaks cluster.

**Solution:** "All schemes" view per district — stacked time series + combined risk score.

**Files:**
- `backend/routers/districts.py` → new endpoint `/districts/{id}/all-schemes`
- `frontend/components/district/MultiSchemeView.tsx`

**Acceptance:** When a district has data across ≥2 schemes, a tab appears showing the combined view.

## 4.8 Geospatial Hotspot Detection

**Problem:** Leaks are rarely isolated. Detecting *regions* not just districts matters.

**Solution:** Run spatial clustering (DBSCAN on lat/lon of district centroids weighted by risk score) to identify anomaly clusters. Render as semi-transparent heat blobs on the map.

**Files:**
- `ml/hotspots.py` — weekly batch job
- `backend/routers/hotspots.py`
- `frontend/components/map/HotspotLayer.tsx` (toggle in legend)

**Acceptance:** Map legend has a "Hotspots" toggle. Enabling it overlays 5–15 cluster polygons nationally with tooltips listing member districts.

## 4.9 Shareable Snapshots

**Problem:** Twitter/X shares lose context — a plain URL doesn't tell the story.

**Solution:**
- `/share/[snapshot_id]` short URLs
- Auto-generate OG image with district name, score, sparkline, LeakWatch logo
- Twitter Card + WhatsApp rich preview

**Files:**
- `frontend/app/share/[id]/page.tsx`
- `frontend/app/share/[id]/opengraph-image.tsx`
- `backend/routers/snapshots.py`

**Acceptance:** Pasting a `/share/*` link into X/WhatsApp/Slack renders a card with district-specific image and stats.

## Task checklist

- [ ] Story Brief PDF generator + button
- [ ] RTI template + authority lookup table
- [ ] Public API tier + key management + developer portal
- [ ] Alert subscriptions (backend + cron + email templates + UI)
- [ ] Community annotations + moderation
- [ ] Benchmark percentile cards
- [ ] Multi-scheme comparison endpoint + tab
- [ ] Hotspot clustering job + map layer
- [ ] Shareable snapshots + dynamic OG images

## Acceptance criteria (phase-wide)

- Every feature above is reachable from the UI in ≤2 clicks from a district page
- At least one real journalist and one RTI activist have tested the workflows
- Public API has ≥1 external developer signup using the free tier
- Alert emails render correctly in Gmail, Outlook, Apple Mail

## Dependencies

- Phases 0–3 complete
- Email provider account (Resend/SendGrid)
- RTI authority dataset sourced (compiled manually or via CIC website)

## Out of scope

- Mobile native apps (future)
- Paid API tier / billing (future)
- Real-time websocket updates (future)
