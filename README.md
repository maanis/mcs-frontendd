# MCS — Motor Claim System (Frontend)

Vite + React + Tailwind CSS v4 single-page app (React Router, **TanStack Query**) for motor insurance claims and
multi-level approvals. It talks to the MCS Spring Boot backend over a JWT-secured REST API.

## Setup

```sh
pnpm install            # or: npm install
cp .env.example .env    # set VITE_API_BASE_URL (default http://localhost:8080)
pnpm dev                # http://localhost:5173
```

Start the backend first (`mvn spring-boot:run`). Backend CORS already allows `http://localhost:5173`.

Default admin (created by the backend on first start): `admin@mcs.com` / `Admin@123`.

## Scripts

```sh
pnpm dev | build | preview | typecheck | lint | test
```

## Dashboards

| Role | Dashboard | Does |
|------|-----------|------|
| User | `/user/*` | raise claims, track own claims |
| Approver (L1/L2/L3) | `/approver/*` | sees only claims waiting on their level; approve → next level, reject → ends |
| Admin | `/admin/*` | all claims, list/create users, list/create approvers with level |

All server data uses **TanStack Query** (caching + `invalidateQueries`); there is no other state store.
Docs: [docs/FRONTEND_API_INTEGRATION.md](docs/FRONTEND_API_INTEGRATION.md) · [docs/CHANGES.md](docs/CHANGES.md) · [docs/CHEATSHEET.md](docs/CHEATSHEET.md)

## Structure

- `src/lib/api/*` — fetch client, backend types, mappers, TanStack Query hooks
- `src/lib/mcs-store.tsx` — `useMCS()` hook over the query cache (session, theme, claims of the current role)
- `src/pages/*` — one file per screen · `src/App.tsx` — routes and role guards
- `src/components/ui/*` — shadcn/ui primitives

When deploying to a static host, add an SPA fallback so deep links (e.g. `/user/claims`) serve `index.html`.
