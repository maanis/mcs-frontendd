# MCS — Motor Claim System

A Vite + React + Tailwind CSS v4 single-page app (React Router) for motor insurance claims and
multi-level approvals. Mock sign-in and `localStorage` persistence only; there is no backend.

## Scripts

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm test           # vitest
npm run lint
```

## Structure

- `src/main.tsx` — entry; `BrowserRouter` + `MCSProvider`
- `src/App.tsx` — route table and role guards
- `src/pages/*` — one file per screen
- `src/lib/mcs-model.ts` / `mcs-store.tsx` — types, zod schemas, seed data, app state
- `src/styles.css` — Tailwind v4 entry and design tokens (no tailwind.config needed)
- `src/components/ui/*` — shadcn/ui primitives

When deploying to a static host, add an SPA fallback so deep links (e.g. `/user/claims`) serve `index.html`.
