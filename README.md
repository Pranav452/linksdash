# Links

Freight analytics workspace: dashboard, shipments grid and shipment file, track & trace, live fleet globe, transit / liner / transshipment analytics, clients, financials, sustainability, fleet, and Excel/CSV reporting.

## Run

```bash
npm install
npm run dev      # http://localhost:3100
npm run build && npm start
```

Sign in at `/login`. Sessions are HMAC-signed httpOnly cookies; set `LINKS_SESSION_SECRET` in production.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4
- SWR for client caching; server-side pagination (20 rows/page), search and filters in route handlers under `app/api`
- MapLibre GL (code-split) for the live globe; SVG charts loaded with `next/dynamic`
- ExcelJS for server-generated `.xlsx` workbooks
- Basemap: Natural Earth 1:50m / 1:110m via `world-atlas`, bundled in `public/geo` (`node scripts/build-geo.mjs` regenerates it)

## Layout

- `lib/data.ts`, `lib/erp.ts`, `lib/clients.ts` — deterministic shipment dataset (fictional companies)
- `lib/query.ts`, `lib/analytics.ts` — global filters and every KPI / breakdown
- `lib/workbook.ts`, `app/api/export` — Excel / CSV export
- `lib/scope.ts`, `lib/auth.ts`, `proxy.ts` — session, admin "view as client" scoping, route protection
