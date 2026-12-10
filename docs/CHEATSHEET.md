# Frontend cheat sheet – "she asked for X, where do I edit?"

Run: `pnpm install` → `cp .env.example .env` → `pnpm dev` (http://localhost:5173). Backend must be running on `VITE_API_BASE_URL`.

| Request | Edit |
|---------|------|
| Backend URL changed | `.env` → `VITE_API_BASE_URL` |
| Cache time (how long data is "fresh") | `src/main.tsx` → `staleTime` (30 s now). Set `0` to always refetch |
| Stop refetch when the tab is focused | `src/main.tsx` → `refetchOnWindowFocus: false` |
| Refresh a list after some action | In the mutation hook: `queryClient.invalidateQueries({ queryKey: [...] })` (`src/lib/api/*.ts`) |
| Add a field to the claim form | 5 places, in this order: ① `claimFormSchema` in `lib/mcs-model.ts` (rules) ② the `<Field>` in `pages/new-claim.tsx` ③ `buildClaimFormData()` in `lib/api/claims.ts` ④ `ApiClaim` in `lib/api/types.ts` + `toClaim()` in `lib/api/mappers.ts` + `Claim` type in `lib/mcs-model.ts` ⑤ show it in `pages/claim-detail.tsx` |
| Change a validation rule / message | `lib/mcs-model.ts` (`claimFormSchema`, `signupSchema`) – backend has the same rule in its `*Api.java` annotation |
| Change the city suggestions | `src/lib/cities.ts` (just a list of names; users can still type any city) |
| Weather chip not showing a temperature | `.env` → `VITE_WEATHER_API_KEY` (free key from openweathermap.org; restart Vite after changing it). A 401 means the key was rejected: create/activate a valid key; without a key only the city name is shown |
| Change the weather call / units | `src/lib/api/weather.ts` (one `fetch` by city name, `units=metric`) |
| Add a menu item | `components/app-shell.tsx` → `userItems` / `approverItems` / `adminItems` |
| Add a page | create `pages/x.tsx`, add `<Route>` in `App.tsx` (+ title in the `TITLES` list at the top of `App.tsx`) |
| Add an API call | copy a hook in `lib/api/claims.ts` or `admin.ts`: `useQuery({ queryKey, queryFn: () => apiFetch(...) })` for reads, `useMutation` for writes |
| Change what an approver sees | `pages/approvals.tsx` (`allPending` filter) and `pages/history.tsx` (`allDecided`) – the backend already limits the data to their level |
| Change who can decide a claim | `pages/claim-detail.tsx` → `canDecide` |
| Change the reject reason length | `pages/claim-detail.tsx` (`trimmed.length < 10`) and the backend `ApproverApi.decide()` |
| Change the approval limits (₹25,000 / ₹50,000) | Admin panel → **Approval limits** (no code). Page: `pages/admin-limits.tsx`, hook: `lib/api/limits.ts`. `DEFAULT_LIMITS` in `lib/mcs-model.ts` is only the fallback while the limits load |
| Change how the range text reads ("Up to ₹25,000") | `levelRangeLabel()` in `lib/mcs-model.ts` |
| Backend deployed on Render | `.env` → `VITE_API_BASE_URL=https://<your-service>.onrender.com` (the first request after idle can take ~30-60 s) |
| Change a status label/colour | `components/mcs-ui.tsx` → `StatusBadge` |
| Add a column to the users/approvers table | `pages/admin-users.tsx` → `AccountTable` |
| New role / dashboard | `AppRole` + `workspaceHome()` in `lib/mcs-model.ts`, `toAppRole()` in `lib/api/mappers.ts`, routes in `App.tsx`, menu in `app-shell.tsx` |

## How data flows (for a quick explanation)

```
Screen  ──useMCS()/hook──►  TanStack Query cache  ──apiFetch──►  Spring Boot API
   ▲                              │  (key = ["claims","mine"] …)
   └──── re-renders ◄─── invalidateQueries(["claims"]) after raise / approve / reject
```

- Read data → `useQuery` (cached by key, shared by all screens).
- Change data → `useMutation`, then `invalidateQueries` so lists refresh.
- Login is a query too (`["session"]`); logging out removes every cached list.

## Debug tips
- Network tab: failing call + response body (`message`, `errors`).
- `401` right after login → token not saved: check `localStorage["mcs-token-v1"]`.
- CORS error → add the frontend URL to backend `app.cors.allowed-origins`.
- Role sees the wrong dashboard → log in again (the role is saved with the session).
