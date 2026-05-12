# Phase 6 — Post-launch

**Duration:** Ongoing after Day 25
**Goal:** Grow LeakWatch from a launched product into a trusted, widely-used civic-tech resource. Operate it responsibly over time.

## Design principles

- **Data breadth over feature depth.** One new scheme ingested beats three new UI features.
- **Credibility compounds.** Every flagged district eventually gets checked against ground truth — track hit rate publicly.
- **Stay boring.** Prefer stable, predictable releases over shiny rewrites.
- **Partner, don't compete.** Feed journalists and civic orgs; don't try to replace them.

## 6.1 Data expansion roadmap

Ingest new schemes in order of impact × data availability:

| Priority | Scheme | Data source | Why |
|---|---|---|---|
| 1 | PM-KISAN | pmkisan.gov.in | Direct benefit transfer, well-documented leaks |
| 2 | PDS (Public Distribution System) | state-level portals | Ration card fraud, grain diversion |
| 3 | Mid-Day Meal Scheme | mdm.nic.in | Attendance fraud, food-quality complaints |
| 4 | PMAY-G (rural housing) | pmayg.nic.in | Ghost beneficiaries |
| 5 | Swachh Bharat Mission | sbm.gov.in | Toilet-construction over-reporting |
| 6 | Ayushman Bharat (PMJAY) | pmjay.gov.in | Phantom claims |

For each new scheme:
- Add `Scheme` row + ingestion script in `ml/ingest/<scheme>.py`
- Domain-tune features (each scheme has its own "weird" signals)
- Retrain ensemble with the new scheme included
- Add landing section at `/schemes/<slug>`

## 6.2 Model governance

### Quarterly retraining
- First week of each fiscal quarter: fetch latest yearly data, retrain, bump version
- Diff report: which districts changed bands, why
- Post summary to `/changelog` + tweet

### Drift monitoring
- Compare feature distributions this quarter vs training distribution
- Alert if KL divergence on any feature exceeds threshold → triggers manual review

### Model card
Maintain `docs/model-card.md` per version:
- Training data range
- Features used
- Known limitations (e.g. "does not account for natural disasters")
- Fairness audit (does the model disproportionately flag one region?)

### Ground-truth feedback loop
- Every flagged district has a "Was this a real leak?" outcome over time (via news reports, RTI responses, CAG audits)
- Track **precision@100** — how many of the top-100 flagged districts were later confirmed anomalous
- Publish this number on `/methodology`. It is the single most credibility-defining metric.

## 6.3 Community & outreach

### Launch list (Week 1 post-launch)
- Post to Hacker News, Reddit r/india, r/MachineLearning
- Email journalists at: The Hindu, IndiaSpend, Factly, Scroll, Newslaundry, The Wire
- Submit to civic-tech aggregators: Civic Data Lab, Open Contracting Partnership, DataMeet
- Tweet thread breaking down one high-profile flagged district as a worked example

### Ongoing
- **Monthly "Flag of the Month" blog post** — deep-dive on one flagged district, paired with a journalist's investigation
- **Quarterly data drop** post with CSV dumps of latest scores
- Maintain a `CONTRIBUTORS.md` crediting anyone who submits data fixes, annotations, PRs

### Partnerships
- Work with **RTI activists** (MKSS, SNS) to validate flagged districts on the ground
- Offer `/api/public/v1` free tier to universities and verified NGOs
- Lightning talks at **rootconf**, **PyCon India**, **FOSS United**

## 6.4 Legal, ethical, and safety

- **Clearly label** everything as statistical anomaly detection, not accusation
- Offer a **right-of-reply** mechanism: district administrators can submit context that appears alongside the score
- Monitor for **defamation/takedown requests** — have a published procedure before the first one arrives
- **Threat model:** bad actors may try to poison training data. Keep source provenance auditable; prefer signed government portals over scraped secondary sources.
- **Privacy:** do not ingest beneficiary-level data even if available. District-level aggregation only.

## 6.5 Financial sustainability

Keep running costs below ₹5,000/month for first year:

| Service | Expected cost |
|---|---|
| Vercel | ₹0 (hobby tier fine up to ~100k req/day) |
| Fly.io | ₹500–1,500 (1–2 shared VMs) |
| Supabase | ₹0 (free tier) → ₹2,000 (pro, when DB > 500 MB) |
| Upstash Redis | ₹0–500 |
| Sentry / Grafana | ₹0 (free tiers) |
| Resend email | ₹0 (free tier, 3k/mo) |
| Domain + Cloudflare | ₹1,000/yr |

Funding options, in order of preference:
1. **Personal runway** — while small
2. **Grants** — FOSS United, Mozilla Foundation, Open Contracting Partnership
3. **Paid API tier** — ₹500/mo for 100k requests, donated to civic-tech orgs
4. **Institutional sponsorship** from a journalism school or research institute

Never: run ads, sell data, take government money (would compromise independence).

## 6.6 Roadmap beyond Year 1

- **State-level drill-down** (sub-district block-level where data exists)
- **Time-series forecasting** — predict next-year anomaly before data drops
- **Cross-scheme network analysis** — if the same contractor appears in flagged districts across schemes, surface that
- **Mobile app** — offline-first, for field journalists with patchy connectivity
- **Multilingual expansion** — add Tamil, Bengali, Telugu, Marathi, Kannada
- **Open dataset releases** — annual zip of all scores + features on Zenodo with DOI
- **Whitepaper / peer-reviewed publication** describing methodology

## 6.7 Sunset criteria

Be honest about when to stop:
- If precision@100 stays below 15% for 3 consecutive quarters → model is noise, pause public launch until fixed
- If legal pressure becomes sustained and unfunded → open-source everything, hand off to an NGO
- If a government body builds an equivalent tool with better data access → partner with them rather than compete

## Ongoing task checklist

- [ ] Set up quarterly retrain cron (calendar + runbook entry)
- [ ] Publish model card v0.1
- [ ] Write first "Flag of the Month" post
- [ ] Send launch emails to 10 journalists
- [ ] Submit to HN / Reddit
- [ ] Track precision@100 dashboard
- [ ] Ingest PM-KISAN (next scheme)
- [ ] File first test RTI using the tool's generator; document the round-trip time
- [ ] Apply to one FOSS grant

## Acceptance criteria

- Quarterly retrains happen on schedule, with a public changelog post
- Precision@100 metric is published and updated
- At least one journalism outlet cites LeakWatch in a story within 6 months of launch
- At least 2 additional schemes live within 12 months
- Monthly uptime ≥ 99.5%

## Dependencies

- Phases 0–5 complete and stable
- At least one trusted external partner (journalist or NGO) willing to provide feedback loop

## Out of scope for this phase

Everything in this phase is long-running. Finishing is not the goal; steady, responsible operation is.
