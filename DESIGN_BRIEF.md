# LeakWatch — Design Brief

This document is a self-contained brief for a design pass on the LeakWatch
frontend. It is meant to be handed to a design tool (Claude Design or similar)
that will produce enhanced page designs and a consistent design system. The
reader is assumed to have **no prior context** on the project.

---

## 1. What LeakWatch is

LeakWatch is an **open civic-tech platform** that detects fund leakage and
anomalies in Indian government welfare schemes. It scores every district in
India on a 0–100 risk scale and explains *why* a flag fired in plain language.

The first scheme covered is **MGNREGA** (the world's largest rural-employment
guarantee programme). More schemes will be added one by one.

The product is end-to-end:

- A **Python ML pipeline** trains an ensemble of unsupervised anomaly models
  (Isolation Forest + Gaussian Mixture + seasonal residuals).
- A **FastAPI backend** serves scores, time series, comparisons, and admin
  jobs.
- A **Next.js 15 frontend** (the surface this brief is about) renders an
  interactive map of India, district drill-downs, leaderboards, comparisons,
  RTI letter generators, alerts, an admin console, and a public developer API
  portal.

### Mission, in one sentence

> Help a non-technical user go from "this district looks off" to a filed RTI
> in under an hour.

---

## 2. Who it's for (personas)

The frontend serves four very different audiences. Designs must read clearly
to each.

| Persona            | Goal on LeakWatch                                                    | What they need from the UI                                                                |
| ------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Journalist**     | Find a story; understand a district fast; export a brief; share.     | Skim-friendly drill-down, plain-language reasons, one-click export, social-friendly OG.   |
| **RTI activist**   | Generate a draft RTI letter targeting the right official.            | Clear "File an RTI" path from any flagged district, prefilled forms, printable templates. |
| **Auditor/researcher** | Reproduce numbers; bulk-score their own data; cite methodology.   | Methodology page, per-feature drift, model version, CSV exports, public API.              |
| **Admin operator** | Run the pipeline, label outcomes, retrain models, manage users.      | Admin console with retrain, datasets, annotations, environment + model status.            |

The unifying audience trait: **mostly Indian, mixed technical literacy,
mixed-language (English + Hindi)**. The product already supports English and
Hindi via an i18n layer — designs must accommodate longer Hindi strings and
right-aligned numerals.

---

## 3. Brand & tone

- **Tone:** factual, calm, citation-heavy. We are *not* an activism brand —
  we surface evidence and let the reader decide. Avoid loud, alarming, or
  partisan visual language.
- **Voice in copy:** plain English, short sentences, present tense.
  ("LeakWatch scores every district…", not "LeakWatch will be scoring…").
- **Numerical credibility:** every statistic has a source, a year, and a
  band. The UI should always show all three together.
- **Domain register:** journalists, lawyers, and policy researchers must take
  this seriously. Visuals should feel closer to *FT/Bloomberg/Reuters
  Graphics* than to a SaaS dashboard.

---

## 4. Existing design system (what to preserve)

The codebase already has a working — but minimal — design system. Designs
should **build on this foundation, not replace it**, so the engineer can
implement enhancements as additive Tailwind classes / new variants rather than
a rewrite.

### 4.1 Stack

- **Next.js 15** App Router, React 19, server components everywhere except
  charts/maps.
- **Tailwind CSS v4** with CSS variables.
- **Radix UI primitives** (dialog, tabs, select, dropdown, popover, tooltip,
  toast, label, separator, slot).
- **shadcn-style component layer** under `frontend/components/ui` —
  `button`, `card`, `badge`, `dialog`, `dropdown-menu`, `input`, `label`,
  `select`, `separator`, `skeleton`, `tabs`.
- **Charts:** Recharts + hand-rolled SVG (e.g. the risk gauge, sparklines).
- **Map:** Leaflet + react-leaflet.
- **Forms:** react-hook-form + zod.
- **State:** Zustand (small) + TanStack Query (server cache).
- **Icons:** lucide-react.
- **Fonts:** Geist Sans (body/UI) and Geist Mono (numbers, code, model
  versions).

### 4.2 Color tokens (current)

Defined as CSS variables in `frontend/app/globals.css` and re-exported as
Tailwind tokens. Light + dark modes both exist.

```
Light                        Dark
--background     #ffffff     #0a0a0a
--foreground     #0a0a0a     #fafafa
--card           #ffffff     #0f0f0f
--popover        #ffffff     #0f0f0f
--primary        #0f172a     #fafafa
--secondary      #f1f5f9     #1f1f1f
--muted          #f1f5f9     #1f1f1f
--accent         #f1f5f9     #1f1f1f
--destructive    #ef4444     #7f1d1d
--border         #e2e8f0     #27272a
--input          #e2e8f0     #27272a
--ring           #0f172a     #d4d4d8
```

### 4.3 Risk-band palette (semantic — non-negotiable)

The risk band is the single most important data visual in the product. Its
colors must remain stable across pages, charts, the map, and badges.

```
Low       green   #16a34a   (●)
Moderate  yellow  #ca8a04   (◐)
High      orange  #ea580c   (◑)
Critical  red     #dc2626   (◕)
Unknown   grey    #6b7280   (○)
```

Each band also has a **hatch/symbol pattern** for accessibility — never rely
on color alone. The current `RiskBadge` component pairs color + symbol +
label.

### 4.4 Power BI dashboard palette (special case)

The `/power-bi` page is intentionally styled as a **Microsoft Power BI
report** — Segoe-like type, tight 2 px grid, dotted canvas, very desaturated
greys, Power-BI-yellow `#F2C811` accent in the nav, neutral chart colors
`#118DFF / #D64550 / #E66C37 / #D9B300`. This dashboard is a *theme variant*
and should keep its distinct look — designs for other pages should not bleed
that aesthetic into them.

### 4.5 Type scale

- Page titles: `text-3xl` to `text-5xl`, bold, tracking-tight.
- Section titles: `text-xl` / `text-2xl` semibold.
- Card titles: `text-base`.
- Body: `text-sm` (UI) / `text-base` (prose).
- Numbers: always `tabular-nums`, often Geist Mono for model versions.

### 4.6 Spacing & layout

- Page wrappers: `container mx-auto px-4 py-8` (or `py-10` for marketing
  pages).
- Sections separated by `space-y-6` to `space-y-12`.
- Grids: 1 col on mobile, 2/3/4 on `md`/`lg`. Drill-down pages use
  `lg:grid-cols-3` with the gauge in 1 column and the reason in 2.

---

## 5. Information architecture (every page)

The full page list, ordered by user importance. For each: purpose, primary
data, key components, and where the design opportunity is.

### 5.1 Public pages

| Route                      | Purpose                                                                                  | Primary data                                                  | Design opportunity                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `/`                        | Landing. Pitch + interactive map + top-5 list + featured cases + district lookup.        | All scored districts (limit 500).                             | Make it *publication-grade*: stronger hero, sharper info hierarchy, better featured-case cards, social-friendly "share this" CTA. |
| `/explore`                 | The map view — filter by scheme/year/state/min-risk/band; sidebar list of top 20.        | Up to 1500 scored districts.                                  | Filter UX is currently a vertical sidebar; explore a sticky filter bar + map + slide-in detail panel.                             |
| `/district/[id]`           | Drill-down. Risk gauge, plain-language reason, SHAP factors, time series, fund chart, history table, multi-scheme tab, benchmark vs neighbours, annotation thread, RTI button, export button, story-brief button. | One district + neighbours + multi-scheme series. | Densest page in the product. Needs hierarchy, sticky action bar, better tab affordance, and a printable layout.                   |
| `/district/[id]/rti`       | Generates a fillable RTI letter template prefilled with the district's flagged metrics.  | RTI template + district data.                                 | Currently text-heavy; design as a "letter preview" with a side panel of editable fields.                                          |
| `/leaderboard`             | Sortable, filterable, exportable table of top-100 flagged districts.                     | Leaderboard rows.                                             | Add row-level sparklines, change rate vs previous year, "investigate" inline action.                                              |
| `/compare`                 | Side-by-side time series for any two districts plus a per-household-funds diff summary.  | Two districts × time series.                                  | Currently two cards stacked; explore a true split-screen with a shared scale and a "this district spends X× per household" stat.  |
| `/schemes/[slug]`          | Per-scheme overview (definition, coverage, rollups).                                     | Scheme metadata + aggregate rollups.                          | Today minimal — needs a real scheme landing layout.                                                                               |
| `/methodology`             | How risk scores are computed: ensemble weights, features, bands, precision@K, drift.     | Methodology + metrics + drift JSON.                           | Long-form prose page. Needs a typographic system for "explainer" pages with inline tables and badge tokens for feature names.     |
| `/about`                   | Project mission, audiences, data sources, contact.                                       | Static.                                                       | Pure prose; could use a stronger hero + an "open source" pull-quote.                                                              |
| `/power-bi`                | A Power-BI-styled single-page executive dashboard (KPIs + 6 visuals).                    | Same scoring data, aggregated.                                | Already polished. Hands-off. Treat as a *theme variant*, not as a regression bar.                                                 |
| `/share/[id]`              | A clean shareable single card for social embeds.                                         | One score.                                                    | Optimize for OG image and screenshot.                                                                                             |
| `/login` / `/register`     | Auth.                                                                                    | Form.                                                         | Currently minimal — needs the brand framing applied.                                                                              |
| `/developers`              | Public-API docs and quickstart.                                                          | Static + endpoint list.                                       | Treat as a small dev-portal; needs better code blocks, copy-button, side nav.                                                     |
| `/developers/keys`         | Mint and revoke API keys.                                                                | User's keys.                                                  | Needs a clean "key created" reveal pattern (one-time secret).                                                                     |

### 5.2 Authenticated user

| Route       | Purpose                                                              |
| ----------- | -------------------------------------------------------------------- |
| `/alerts`   | Subscribe to email alerts by state / band / threshold; manage subs.  |
| `/upload`   | Upload a CSV of district-year rows to score against the live model.  |

### 5.3 Admin (role = `admin`)

| Route                  | Purpose                                                                  |
| ---------------------- | ------------------------------------------------------------------------ |
| `/admin`               | Environment, model version, counts (states/districts/scores/users/jobs). |
| `/admin/datasets`      | Uploaded datasets browser.                                               |
| `/admin/retrain`       | Trigger a retrain job and watch it stream.                               |
| `/admin/annotations`   | Editor queue for ground-truth outcome labels.                            |

### 5.4 Global

- **Header**: brand wordmark + nav (`Explore`, `Leaderboard`, `Compare`,
  `Power BI Dashboard` with a yellow `BI` chip, conditional `Alerts`),
  locale switcher (EN/HI), theme toggle, login or admin/logout. Sticky,
  bordered, backdrop-blurred.
- **Footer**: not yet designed — would benefit from a proper data-sources +
  attribution + license footer.

---

## 6. Component inventory

These already exist and are used across pages. Designs should reuse and
extend, not duplicate.

### 6.1 Primitives (shadcn-style, in `frontend/components/ui`)

`Button` (variants: default, destructive, outline, secondary, ghost, link;
sizes: sm, default, lg, icon), `Card` (+Header/Title/Content), `Badge`,
`Dialog`, `DropdownMenu`, `Input`, `Label`, `Select`, `Separator`,
`Skeleton`, `Tabs` (+List/Trigger/Content).

### 6.2 Domain components

- **`RiskBadge`** — colored pill with band symbol + label.
- **`RiskGauge`** — semicircular SVG gauge, 0–100, colored by band.
- **`TimeSeriesChart`** — funds + households-worked + risk over time.
- **`FundAllocationChart`** — yearly bars, colored by risk band.
- **`ShapWaterfall`** — top SHAP contributors as a horizontal waterfall.
- **`IndiaMap` / `IndiaMapClient`** — Leaflet choropleth of all districts
  with hotspot overlay; tile-marker color by band.
- **`MapLegend`** — band legend overlay for the map.
- **`HotspotLayer`** — geo-cluster overlay.
- **`FilterBar`** — scheme / year / state / min-risk / band selectors.
- **`DistrictSelector`** — searchable district autocomplete.
- **`ReasonCard`** — plain-language explanation + top factors list.
- **`BenchmarkCard`** — district vs peer-group stats.
- **`MultiSchemeView`** — per-scheme tabs for one district.
- **`AnnotationThread`** — comment thread on a district (auth-only).
- **`ExportButton`** — PDF brief download.
- **`StoryBriefButton`** — generate a journalist-friendly summary.
- **`RTITemplate`** — fillable RTI letter component.
- **Power-BI-only:** `Tile`, `Kpi`, `Sparkline`, `MiniBar`,
  `RiskDistributionColumn`, `RiskBandDonut`, `StateRiskBarChart`,
  `StateAverageRiskChart`, `DriftBarChart`. These keep their distinct
  Power-BI styling.

### 6.3 Animation primitives (Power BI page only)

Defined as `@keyframes lw-pbi-*` in globals.css (`fade-in-up`, `bar-grow`,
`accent-grow`, `spark-draw`, `pulse-soft`, `tile-pop`). All wrapped in a
`prefers-reduced-motion` reset.

---

## 7. Data shapes the UI renders

So that page designs can use realistic content rather than placeholders.

```ts
ScoreRow {
  district_id: number; district: string; state: string;
  scheme: "MGNREGA" | string;
  year: number;                 // financial year, e.g. 2023
  risk_score: number;           // 0–100
  band: "Low" | "Moderate" | "High" | "Critical";
  reason?: string;              // 1–2 sentences, plain English
  top_factors?: { feature: string; contribution: number; direction: "+" | "−" }[];
  model_version?: string;       // e.g. "v0.4.2-mgnrega"
}

LeaderboardEntry extends ScoreRow { rank: number; }

DistrictDetail {
  id: number; name: string; state: string; population?: number;
  latest_score: ScoreRow | null;
  history: { year: number; risk_score: number; band: string; model_version: string }[];
}

TimeseriesPoint {
  year: number;
  funds: number | null;                 // in lakh of rupees
  households_worked: number | null;
  persondays_generated: number | null;
  risk_score: number | null;
  band: string | null;
}

DriftReport {
  scheme: string; model_version: string; threshold: number;
  kl_per_feature: Record<string, number>;
  breaches: string[];
}
```

### Numeric conventions

- Funds are stored in **lakh of rupees** (`₹1 L = ₹100,000`) and rendered
  via `formatFundsLakh()` — values ≥ 100 L collapse to crore.
- All counts use **Indian numbering** (`toLocaleString("en-IN")`) — lakh /
  crore separators, not thousands.
- Use **Geist Mono** for any model-version, version hash, or feature name
  (they read as identifiers, not prose).

---

## 8. Where the design pass should focus

In rough priority order — what would make the biggest difference if
re-designed.

1. **Landing (`/`)** — currently looks like a developer template. It needs
   to feel like the front page of a publication. Stronger hero, a real
   "featured case" treatment with risk + reason + thumbnail, and a clearer
   secondary section for "how it works" / "for journalists / activists /
   researchers".
2. **District drill-down (`/district/[id]`)** — the densest page and the
   one that actually sells the product. Needs sharper hierarchy between the
   gauge, the plain-language reason, the SHAP factors, and the time-series
   tabs. A sticky **action bar** for *Export PDF / File RTI / Story Brief /
   Share* would help. Print stylesheet would help auditors.
3. **Methodology (`/methodology`)** — long explainer page that sells
   credibility. Currently a flat prose document. Could become a real
   editorial layout: callouts, side notes, a "what each feature means"
   glossary, big precision@K and drift tables that read as evidence.
4. **Compare (`/compare`)** — reframe from two cards to a true split-screen
   with shared axes and a single anchored "the difference" line ("X spends
   2.4× per household compared to Y").
5. **Leaderboard (`/leaderboard`)** — add inline sparkline + delta-vs-last-year
   columns, and a "filter chip" row for state/scheme.
6. **Auth + onboarding (`/login`, `/register`, `/developers`)** — currently
   minimal forms. Bring the brand language to them so a developer landing on
   `/developers` immediately understands the product.
7. **A real footer** — data sources, license, attribution requirement,
   GitHub link, last-updated stamp.
8. **Empty / error states** — many pages currently show only "No scored
   districts yet — run the ML pipeline." A consistent empty-state pattern
   (icon + 1-line cause + 1-line next step) would carry the whole UI.

---

## 9. Constraints and "do not's"

- **Do not change the risk-band palette.** It is referenced from the map,
  badges, charts, and database-backed colors. New designs must use the same
  five colors for `Low / Moderate / High / Critical / Unknown`.
- **Do not redesign the Power BI page (`/power-bi`).** It is intentionally
  styled to look like a Microsoft Power BI report and should remain a theme
  variant. New components should not adopt its 11 px Segoe-style typography.
- **Keep the dual-locale layout.** Hindi strings can be 30–60 % longer than
  English. Don't fix widths — use `min-w-0` + `truncate` patterns where
  collapse is acceptable.
- **Keep Light + Dark mode.** Both exist today. Every new token must come
  with a dark-mode counterpart.
- **Keep accessibility.** Risk band must always pair color + symbol + label.
  Maintain `aria-label` on all icon-only buttons. Honour
  `prefers-reduced-motion` (already set up for the Power BI page).
- **Keep server-component first.** Most pages render on the server. Avoid
  designs that require heavy client-side state for things that can be a
  server component (e.g. don't propose a client-side modal for what is
  currently a server-rendered page).
- **No third-party brand colors** outside the Power BI page.

---

## 10. Deliverables we'd love from the design pass

1. A refreshed **`globals.css` token palette** — additive, layered on top of
   the existing variables. Propose the new token names + light/dark hexes.
2. **Page-level designs** for at least: landing, district drill-down,
   methodology, compare, leaderboard.
3. A consistent **empty / error / loading** state spec (illustration or
   icon + headline + single action).
4. A consistent **footer** with data sources and license attribution.
5. A **printable layout** spec for the district drill-down (auditors need
   this).
6. **OG image** templates for `/`, `/district/[id]`, `/share/[id]` so
   shared links feel like a publication's, not a generic site.
7. Notes on **what to merge into the existing `components/ui` layer** vs
   what should be a new domain component.

---

## 11. One-paragraph elevator pitch (for any visual you generate)

> LeakWatch is a public, open-source watchdog that scores every district in
> India for fund-leakage risk in welfare programmes. Type a district name,
> see a risk score from 0 to 100, read a plain-English reason, look at the
> trend, and — if it looks suspicious — generate an RTI letter and file it.
> It is built for journalists, RTI activists, auditors, and researchers, and
> it pairs an ML pipeline with public methodology so every number can be
> traced back to a feature, a model version, and a data source.

That is the feeling every page should leave with the reader: *here is
evidence; here is what to do with it.*
