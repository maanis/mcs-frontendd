# Frontend API Integration (TanStack Query only)

Backend: Spring Boot MCS API (see the backend `docs/API_DOCUMENTATION.md`). Base URL: `VITE_API_BASE_URL` (default `http://localhost:8080`).

All app state is in the **TanStack Query cache** – no Context, Redux or Zustand. Server data is cached, shared between
screens and refreshed by **invalidating query keys** after a change.

## The three dashboards

| Role (from signin) | Dashboard | Screens | Data |
|--------------------|-----------|---------|------|
| `USER` | `/user/*` | Dashboard, Raise claim, My claims, Claim detail | `GET /api/claims/my` |
| `APPROVER` (L1/L2/L3) | `/approver/*` | Dashboard, Approvals (queue), History, Claim detail | `GET /api/approver/claims?view=pending\|history` – only their level |
| `ADMIN` | `/admin/*` | Dashboard, All claims, Users & approvers | `GET /api/admin/claims`, `/api/admin/users`, `/api/admin/approvers` |

The role comes from the server (`user.role`); there is no role picker. Wrong-role URLs redirect to login.

## Code map

```
src/lib/api/
├── client.ts    apiFetch(), ApiError, token storage, 401 handler
├── types.ts     backend request/response types
├── mappers.ts   backend claim -> UI claim, backend user -> session
├── auth.ts      useSignupMutation, useSigninMutation, useLogoutMutation
├── claims.ts    user / approver / admin claim hooks + claimKeys
└── admin.ts     admin user + approver hooks + adminKeys
src/lib/mcs-store.tsx   useMCS() – session, theme and the claims of the current role (all from the query cache)
src/main.tsx            QueryClient defaults (caching) + 401 handler
```

## Query keys, caching and invalidation

| Query key | Hook | Endpoint | Role |
|-----------|------|----------|------|
| `["session"]` | `useMCS().auth` | – (localStorage) | all |
| `["theme"]` | `useMCS().theme` | – (localStorage) | all |
| `["claims","mine"]` | `useMyClaimsQuery` | `GET /api/claims/my` | USER |
| `["claims","approver","pending"]` | `useApproverClaimsQuery("pending")` | `GET /api/approver/claims?view=pending` | APPROVER |
| `["claims","approver","history"]` | `useApproverClaimsQuery("history")` | `GET /api/approver/claims?view=history` | APPROVER |
| `["claims","admin"]` | `useAdminClaimsQuery` | `GET /api/admin/claims` | ADMIN |
| `["admin","users"]` | `useUsersQuery` | `GET /api/admin/users?role=USER` | ADMIN |
| `["admin","approvers"]` | `useApproversQuery` | `GET /api/admin/approvers` | ADMIN |
| `["approval-limits"]` | `useApprovalLimitsQuery` | `GET /api/approval-limits` | all logged-in |

**Caching rules** (`src/main.tsx`): data is *fresh* for 30 s (no refetch), kept in cache for 5 min after the last screen
stops using it, and refetched when the browser tab regains focus. The same key is requested once and shared by every screen.

**Invalidation** (what refreshes after a change):

| Action (mutation) | Invalidates | Result |
|-------------------|-------------|--------|
| Raise claim `useRaiseClaimMutation` | `["claims"]` (all claim lists) | new claim appears in My claims, admin list and the L1 queue |
| Approve / reject `useDecisionMutation` | `["claims"]` (all claim lists) | claim leaves this level's queue, moves to the next level, or finishes; user and admin see the new status |
| Create user `useRegisterUserMutation` | `["admin","users"]` | users table + dashboard count |
| Create approver `useRegisterApproverMutation` | `["admin","approvers"]` | approvers table + L1/L2/L3 counts |
| Save approval limits `useUpdateApprovalLimitsMutation` | `["approval-limits"]` | new limits show in the claim form route preview, the approver-level dropdown and the admin dashboard |
| Sign in | sets `["session"]` | `startSession()` |
| Sign out / 401 | removes every cached list, clears `["session"]` | `endSession()` |

`invalidateQueries({ queryKey: ["claims"] })` matches every key that *starts with* `"claims"`; only lists that are currently
on screen refetch immediately, the others refetch the next time they are used.

## Hooks

### Auth (`api/auth.ts`)
- `useSignupMutation()` – `POST /api/auth/signup` → `{ message, user }` (USER only).
- `useSigninMutation()` – `POST /api/auth/signin`; stores the JWT in localStorage (`mcs-token-v1`) on success. The screens then call `signIn(toSession(res.user))` and navigate to `workspaceHome(role)`.
- `useLogoutMutation()` – `POST /api/auth/logout`; called from `signOut()` which also clears the cache.

### Claims (`api/claims.ts`)
- `useRaiseClaimMutation()` – `POST /api/claims` (multipart). Input `{ values, files: { dl, rc, vehicleImages } }`; min 2 vehicle images.
- `useMyClaimsQuery(enabled)` – user's claims.
- `useApproverClaimsQuery(view, enabled)` – `view` is `"pending"` or `"history"`.
- `useDecisionMutation()` – `POST /api/approver/claims/{claimNumber}/decision` with `{ action: "APPROVED"|"REJECTED", remarks }`. Reject needs a reason of 10+ characters. Approve moves the claim to the next level; reject ends it.
- `useAdminClaimsQuery(enabled)` – all claims.

### Admin (`api/admin.ts`)
- `useUsersQuery()`, `useApproversQuery()` – lists.
- `useRegisterUserMutation()` – `POST /api/admin/users` body `{ name, email, password, phone, location }`.
- `useRegisterApproverMutation()` – `POST /api/admin/approvers` same body + `level: 1|2|3`.

### The `useMCS()` hook
Returns `auth`, `claims` (for the current role), `claimsLoading`, `claimsError`, `refetchClaims`, `getClaim(id)`,
`decideClaim(id, "approved"|"rejected", remarks)`, `signIn`, `signOut`, `theme`, `setTheme`, `weatherCity`.
For an approver `claims` = claims waiting on their level + claims they already decided.

## Approval limits (admin editable)

`src/lib/api/limits.ts`: `useApprovalLimitsQuery()` reads `GET /api/approval-limits`; `useUpdateApprovalLimitsMutation()` sends
`PUT /api/admin/approval-limits` with `{ level1Limit, level2Limit }` (level 2 must be greater than level 1).
- **L1** up to `level1`, **L2** `level1 + 1` to `level2`, **L3** above `level2` (defaults ₹25,000 / ₹50,000).
- Admin page: **Approval limits** (`/admin/limits`, `pages/admin-limits.tsx`) with a live "how claims are routed" preview.
- Used by: the claim form's approval-route preview (`pages/new-claim.tsx`), the approver level dropdown (`pages/admin-users.tsx`) and the admin dashboard cards. Labels come from `levelRangeLabel()` in `lib/mcs-model.ts`.
- A change applies to claims raised **after** saving; claims already raised keep their levels.

## Location and weather

- **Location = city.** Captured at signup (and when the admin creates a user/approver) as one text field, `location`, with
  autocomplete suggestions from `src/lib/cities.ts` (`<CityInput />`). It is stored on the account and returned in `user.location`.
- **Weather chip** (top bar) uses `useWeatherQuery(city)` in `src/lib/api/weather.ts`: **one** request,
  `GET https://api.openweathermap.org/data/2.5/weather?q=<city>&units=metric&appid=<key>`; no coordinates, no browser
  geolocation. Cache key `["weather", "<city>"]`, fresh for 10 minutes. Needs `VITE_WEATHER_API_KEY` in `.env`; without a key
  (or if the city is unknown) the chip shows only the city name. A `401` means OpenWeatherMap rejected the key; replace it
  with an active key and restart the frontend dev server. The chip's hover text shows this error.

## Approval flow in the UI

1. User raises a claim → status Pending, waiting on level 1.
2. An L1 approver sees it in **Approvals**; **Approve** sends it to level 2 (or finishes it if only 1 level is needed) and it moves to their **History**.
3. An L2 approver then sees it in their queue, and so on up to L3. **Reject** at any level ends the claim at once.
4. The approver can decide only when `claim.currentLevel === auth.approverLevel`; admins and users see the claim read-only with its approval timeline.

## Errors

Every non-2xx response throws `ApiError` (`status`, `message`, `fieldErrors`). `applyApiFieldErrors()` (`lib/form-utils.ts`)
copies `fieldErrors` onto the matching form fields. A `401` on an authenticated request clears the session and returns to login.

| Status | Where it shows |
|--------|----------------|
| 0 | toast "Cannot reach the server…" |
| 400 | under the form fields (+ toast) |
| 401 | sign-in: toast; elsewhere: back to login |
| 403 | toast (e.g. claim is not waiting on your level) |
| 409 | toast (email exists / claim already finished) |
| 413 | toast (file over 5 MB) |

## Not covered by the backend (yet)

- Claim file download / preview (names, types and sizes are shown).
- Claim status search by claim number for users is available (`GET /api/claims/{claimNumber}`) but the UI searches the already-loaded "My claims" list.
- Email notifications and bulk Excel approval.
