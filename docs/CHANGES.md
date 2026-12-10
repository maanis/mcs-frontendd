# What changed in the frontend (and why)

## New: three dashboards
| Role | Pages |
|------|-------|
| **Admin** (`/admin/*`) | `admin-dashboard.tsx` (counts + all-claims overview), `admin-claims.tsx` (search / filter all claims), `admin-users.tsx` (tabs: users, approvers with level; **Create user** and **Create approver (L1/L2/L3)** dialogs) |
| **Approver** (`/approver/*`) | `approvals.tsx` now shows only claims waiting on **their level**; approve → next level, reject → claim ends. `history.tsx` shows what they decided. Dashboard is filtered to their level |
| **User** (`/user/*`) | unchanged screens; data now comes from `GET /api/claims/my` |

## Backend integration (all with TanStack Query)
- Sign up (user only), sign in, sign out (token revoked on the server).
- Raise claim (multipart, min 2 vehicle images), my claims.
- Approver queue / history / approve / reject.
- Admin: all claims, users, approvers, create user, create approver with level.
- `claim-detail.tsx`: decision buttons appear only for the approver whose level the claim is waiting on; everyone else sees it read-only with the approval timeline.

## State management: TanStack Query only
`src/lib/mcs-store.tsx` used to be a React Context with localStorage copies of claims. It is now a plain hook (`useMCS`)
over the query cache: session, theme and claims are all queries; lists are refreshed by `invalidateQueries`.
Caching is configured once in `src/main.tsx`. See `docs/FRONTEND_API_INTEGRATION.md`.

## Simplified (removed) – so changes are easy to make on the spot
| Removed | Why |
|---------|-----|
| React Context provider (`MCSProvider`) | State now lives only in TanStack Query: one place to look |
| localStorage copies of claims, decisions and "my claims" | Fake / out-of-sync data; claims now always come from the backend |
| Approval limits page | It only changed a browser-local value. Real limits are in the backend `application.properties` |
| Excel import dialog + `claim-import.ts` + `xlsx` package | Created local-only claims that did not exist on the server; the backend needs files per claim |
| Approve / reject stub buttons on "My claims" | Leftover demo code (users cannot approve) |
| Artificial 200 ms loading delay on "My claims" | Now uses the real loading state |
| Role picker on login / signup | The server decides the role |
| Level tabs on the approvals page | An approver only has one level |

Kept as is: the two signup entry points (`login.tsx` signup mode and `signup.tsx`), the claim form, themes and weather chip.

## Files changed / added
- **Added:** `lib/api/*` (client, types, mappers, auth, claims, admin), `pages/admin-*.tsx`, `.env.example`, `docs/*`
- **Rewritten:** `lib/mcs-store.tsx`, `main.tsx`, `pages/approvals.tsx`, `pages/approver-dashboard.tsx`
- **Edited:** `App.tsx` (admin routes, theme), `components/app-shell.tsx` (admin menu, banner), `pages/login.tsx`, `pages/signup.tsx`, `pages/new-claim.tsx`, `pages/claim-detail.tsx`, `pages/my-claims.tsx`, `pages/history.tsx`, `pages/home.tsx`, `lib/mcs-model.ts`, `lib/form-utils.ts`, tests
- **Deleted:** `pages/limits.tsx`, `components/import-dialog.tsx`, `lib/claim-import.ts`

## Location and weather (latest)
- City field now has autocomplete suggestions (`lib/cities.ts`, `components/city-input.tsx`) on signup and on the admin create-user / create-approver forms.
- Weather simplified to a single API call by city name (`lib/api/weather.ts`, OpenWeatherMap, TanStack Query cached). Removed: browser GPS, reverse geocoding, IP lookup, city-to-coordinates geocoding, Open-Meteo, sessionStorage cache and weather-code mapping.
- New env var `VITE_WEATHER_API_KEY` (see `.env.example`).

## Approval limits from the admin panel (latest)
- New page **Approval limits** (`/admin/limits`) to edit the L1 / L2 amount limits; hook in `lib/api/limits.ts` (TanStack Query, cached, invalidated on save).
- The claim form route preview, the approver-level dropdown and the admin dashboard now use the saved limits instead of fixed numbers (`DEFAULT_LIMITS` is only a fallback).
- Menu item "Approval limits" added for the admin.
