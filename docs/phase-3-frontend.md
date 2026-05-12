# Phase 3 — Frontend

**Duration:** 7 days (Days 10–16)
**Goal:** A Next.js 15 app that lets anyone explore leak-risk scores on an interactive India map, drill into any district, compare districts, and export reports.

## Design principles

- **Map-first.** The home page is the India choropleth. Everything else is one click away.
- **Fast cold loads.** Static generate what doesn't change daily; revalidate scores hourly.
- **Accessible + responsive.** WCAG AA, works on a low-end Android phone.
- **Typed API client.** Generated from backend OpenAPI spec — no hand-written fetch.
- **Component-driven.** shadcn/ui primitives; nothing custom unless shadcn lacks it.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 App Router + TypeScript | SSR/ISR, file routing, modern React |
| Styling | Tailwind CSS v4 | Ubiquitous, predictable |
| UI primitives | shadcn/ui | Copy-paste, fully customizable, a11y built in |
| Map | react-leaflet + OSM tiles | No API key, free, fine for India |
| Charts | Recharts | React-native, good enough for time series + SHAP bars |
| Data fetching | TanStack Query | Cache, retries, background refetch |
| State | Zustand | Minimal global state for filters |
| Forms | react-hook-form + zod | Typed validation matches backend Pydantic |
| Auth | NextAuth (Credentials provider) | JWT from our backend |
| API client | openapi-typescript + fetch wrapper | Types stay in sync with backend |
| i18n | next-intl | English + Hindi from launch |
| Testing | Playwright (E2E), Vitest (unit) | |

## File layout

```
frontend/
├── app/
│   ├── layout.tsx                  root layout, theme, providers
│   ├── page.tsx                    landing (India map hero)
│   ├── explore/page.tsx            full map with filters sidebar
│   ├── district/[id]/page.tsx      drill-down
│   ├── district/[id]/opengraph-image.tsx   dynamic OG image
│   ├── leaderboard/page.tsx        top-N flagged table
│   ├── compare/page.tsx            side-by-side
│   ├── upload/page.tsx             CSV upload + live scoring
│   ├── schemes/[slug]/page.tsx     per-scheme overview
│   ├── methodology/page.tsx        static MDX
│   ├── about/page.tsx              static MDX
│   ├── login/page.tsx
│   ├── admin/
│   │   ├── layout.tsx              admin guard
│   │   ├── page.tsx                dashboard
│   │   ├── retrain/page.tsx
│   │   └── datasets/page.tsx
│   ├── api/auth/[...nextauth]/route.ts
│   └── globals.css
├── components/
│   ├── map/
│   │   ├── IndiaMap.tsx
│   │   ├── MapLegend.tsx
│   │   └── DistrictPopup.tsx
│   ├── charts/
│   │   ├── TimeSeriesChart.tsx
│   │   ├── ShapWaterfall.tsx
│   │   └── RiskGauge.tsx
│   ├── district/
│   │   ├── ReasonCard.tsx
│   │   ├── RiskBadge.tsx
│   │   └── ExportButton.tsx
│   ├── filters/FilterBar.tsx
│   ├── layout/{Header,Footer,ThemeToggle}.tsx
│   └── ui/                         shadcn components (button, card, dialog, …)
├── lib/
│   ├── api.ts                      typed fetch client
│   ├── api-types.ts                generated from OpenAPI
│   ├── query-client.ts
│   ├── auth.ts
│   └── utils.ts
├── stores/
│   └── filters.ts                  Zustand filter state
├── public/
│   ├── geo/india-districts.geojson
│   └── og/default.png
├── messages/
│   ├── en.json
│   └── hi.json
├── tests/
│   ├── e2e/
│   │   ├── map-to-drilldown.spec.ts
│   │   ├── compare.spec.ts
│   │   └── upload.spec.ts
│   └── unit/
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## 3.1 Pages

### `/` — Landing
- Hero: India choropleth map, animated load
- Headline: "Find the money that never reached the people who needed it."
- 3 stat counters: districts tracked, schemes covered, model version
- CTA: "Explore the map" → `/explore`
- Below fold: 3 featured case studies (top-flagged districts)

### `/explore`
- Full-screen map, filter sidebar, top-N panel
- Filters: scheme, year, state, min risk score, band
- Clicking a district → route `/district/[id]`
- URL query-string reflects filter state (shareable)

### `/district/[id]`
- Header: district name, state, risk badge, scheme toggle
- **RiskGauge** 0–100 prominent
- **ReasonCard** — plain-English explanation
- **TimeSeriesChart** — funds, households, score over years
- **ShapWaterfall** — top 5 contributing features
- Sidebar: neighbor comparison, export buttons (PDF, CSV, share link)
- Annotations section (logged-in users)

### `/leaderboard`
- Sortable table: district, state, scheme, year, score, band, trend
- Export CSV button
- Filter: scheme, year, state, min score

### `/compare`
- Two district pickers (autocomplete)
- Synced charts side-by-side: time series, risk score, feature contributions
- Diff summary: "District A spends 2.3× more per household"

### `/upload`
- Drag-and-drop CSV zone
- Schema help: column names + sample row
- Progress bar during scoring
- Result: scored CSV download + top-10 flagged rows preview

### `/schemes/[slug]`
- Overview per scheme: total funds tracked, flagged districts, worst offenders
- Mini-map filtered to scheme

### `/methodology`, `/about` — static MDX

### `/admin/*` — guarded via NextAuth role check

## 3.2 Key components

- **`<IndiaMap>`** — react-leaflet with `GeoJSON` layer; color per district from `/api/scores`; tooltip on hover; click → route
- **`<RiskGauge>`** — SVG semi-circle 0–100 with band color
- **`<TimeSeriesChart>`** — Recharts, 3 lines (funds, households, score), brush zoom
- **`<ShapWaterfall>`** — horizontal bar chart, red/green for +/- contribution
- **`<ReasonCard>`** — rendered markdown with severity icon + top factors list
- **`<FilterBar>`** — controlled inputs bound to Zustand store; URL-sync via `useSearchParams`
- **`<ExportButton>`** — dropdown: PDF, CSV, copy shareable link, share to X/WhatsApp
- **`<RiskBadge>`** — pill component: Low (green), Moderate (yellow), High (orange), Critical (red)

## 3.3 Data flow

1. **Server components** fetch initial page data from backend (cached via Next fetch `revalidate: 3600`)
2. **Client components** use TanStack Query for interactive updates (filter changes, comparisons)
3. **Mutations** (`/upload`, `/annotations`) go through TanStack Query mutations + optimistic updates
4. **Auth state** via NextAuth session; JWT attached to every API call by a shared `fetcher`

## 3.4 UX polish

- Dark mode (system + manual toggle)
- Loading skeletons for every async component
- Empty states with helpful CTAs
- Error boundaries with retry
- Mobile: map collapses to list view; filters become bottom sheet
- i18n: English + Hindi, lang switcher in header
- a11y: keyboard nav on map, ARIA labels, color-blind-safe palette (not red/green alone — use patterns)
- OG images: per-district dynamic OG via `opengraph-image.tsx` — social shares show risk score

## 3.5 Performance targets

- LCP < 2.5s on 4G
- Map first paint < 1.5s (district GeoJSON lazy-loaded per state)
- Lighthouse: Performance ≥ 90, A11y ≥ 95, Best Practices ≥ 95, SEO ≥ 95

## Deliverables

1. All pages listed above implemented
2. Typed API client generated from backend OpenAPI
3. Playwright E2E for 3 critical flows: map → drill-down, compare, upload
4. i18n for English + Hindi
5. Deployable to Vercel (preview URL on every PR)
6. Lighthouse scores meet targets on production build

## Task checklist

- [ ] `npx create-next-app@latest frontend --typescript --tailwind --app`
- [ ] Install deps: shadcn, react-leaflet, recharts, tanstack query, zustand, next-intl, next-auth, openapi-typescript
- [ ] Configure shadcn + seed components
- [ ] Generate typed API client from backend OpenAPI
- [ ] Build root layout + theme + providers
- [ ] Build `<IndiaMap>` with static GeoJSON
- [ ] Wire `<IndiaMap>` to `/api/scores`
- [ ] Build landing page
- [ ] Build `/explore` with filters + URL sync
- [ ] Build `/district/[id]` with all charts
- [ ] Build `/leaderboard`, `/compare`, `/upload`
- [ ] Build `/schemes/[slug]`, `/methodology`, `/about`
- [ ] Implement NextAuth credentials flow
- [ ] Build `/admin/*` pages
- [ ] Add i18n with English + Hindi
- [ ] Add dark mode + theme toggle
- [ ] Add dynamic OG images for district pages
- [ ] Write Playwright E2E tests
- [ ] Lighthouse audit + fix

## Acceptance criteria

- `npm run dev` boots the app against local backend
- Map loads within 2s on throttled 4G
- Clicking any district navigates to its drill-down with correct data
- Upload flow: drop CSV → see progress → download scored CSV
- Dark mode persists across reloads
- Hindi locale switches all strings
- All Playwright tests green in CI

## Dependencies

- Phase 2 backend running and reachable
- District GeoJSON sourced (`datameet/maps` or equivalent)

## Out of scope

- Email alert UI (Phase 4)
- RTI letter generator UI (Phase 4)
- Production deploy config (Phase 5)
