import { useCallback, useEffect, useMemo } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useLogoutMutation } from "@/lib/api/auth";
import { useAdminClaimsQuery, useApproverClaimsQuery, useDecisionMutation, useMyClaimsQuery } from "@/lib/api/claims";
import { ApiError, tokenStorage } from "@/lib/api/client";
import type { AuthSession, Claim } from "@/lib/mcs-model";

/**
 * ALL app state lives in the TanStack Query cache - there is no Context / Redux / Zustand.
 *
 *   ["session"]                              logged-in user      (saved in localStorage, kept forever in cache)
 *   ["theme"]                                light / dark        (saved in localStorage)
 *   ["claims", "mine"]                       USER      GET /api/claims/my
 *   ["claims", "approver", "pending"|"history"]  APPROVER  GET /api/approver/claims?view=
 *   ["claims", "admin"]                      ADMIN     GET /api/admin/claims
 *   ["admin", "users"] / ["admin", "approvers"]  ADMIN lists
 *
 * After a change (raise claim, approve / reject, register user) the matching keys are invalidated,
 * so the lists refetch automatically. Same key = same cache = one request, shared by every screen.
 */

const SESSION_KEY = "mcs-session-v2";
const THEME_KEY = "mcs-theme-v1";
export const sessionQueryKey = ["session"] as const;
export const themeQueryKey = ["theme"] as const;

export type { AuthSession };
export type ThemeMode = "light" | "dark";

// ---------------- session ----------------

function readStoredSession(): AuthSession | null {
  try {
    if (!tokenStorage.get()) return null; // no token = not logged in
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

/** Save the login after a successful signin. */
export function startSession(queryClient: QueryClient, session: AuthSession) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  queryClient.setQueryData(sessionQueryKey, session);
}

/** Forget the login: token, saved session and every cached list. */
export function endSession(queryClient: QueryClient) {
  tokenStorage.clear();
  window.localStorage.removeItem(SESSION_KEY);
  queryClient.setQueryData(sessionQueryKey, null);
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] && query.queryKey[0] !== themeQueryKey[0],
  });
}

function useSession(): AuthSession | null {
  const { data } = useQuery<AuthSession | null>({
    queryKey: sessionQueryKey,
    queryFn: readStoredSession,
    initialData: readStoredSession,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data ?? null;
}

// ---------------- theme ----------------

function readStoredTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function useThemeQuery(): ThemeMode {
  const { data } = useQuery<ThemeMode>({
    queryKey: themeQueryKey,
    queryFn: readStoredTheme,
    initialData: readStoredTheme,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
}

/** Call once (in App) so the `dark` class follows the theme. */
export function useApplyTheme() {
  const theme = useThemeQuery();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
}

// ---------------- the hook every screen uses ----------------

export function useMCS() {
  const queryClient = useQueryClient();
  const auth = useSession();
  const theme = useThemeQuery();
  const logout = useLogoutMutation();
  const decision = useDecisionMutation();

  // one query per role; `enabled` keeps the other roles' queries idle
  const role = auth?.role;
  const mine = useMyClaimsQuery(role === "user");
  const pending = useApproverClaimsQuery("pending", role === "approver");
  const history = useApproverClaimsQuery("history", role === "approver");
  const all = useAdminClaimsQuery(role === "admin");

  const claims = useMemo<Claim[]>(() => {
    if (role === "user") return mine.data ?? [];
    if (role === "admin") return all.data ?? [];
    if (role === "approver") {
      // waiting on my level first, then claims I already decided (no duplicates)
      const waiting = pending.data ?? [];
      const ids = new Set(waiting.map((claim) => claim.id));
      return [...waiting, ...(history.data ?? []).filter((claim) => !ids.has(claim.id))];
    }
    return [];
  }, [role, mine.data, all.data, pending.data, history.data]);

  const active = role === "user" ? mine : role === "admin" ? all : pending;
  const claimsError = active.error instanceof ApiError ? active.error : null;
  const claimsLoading = active.isLoading && active.fetchStatus !== "idle";
  const { refetch } = active;

  const { mutate: sendLogout } = logout;
  const { mutateAsync: sendDecision } = decision;

  return {
    ready: true,
    auth,
    claims,
    claimsLoading,
    claimsError,
    refetchClaims: useCallback(() => void refetch(), [refetch]),
    getClaim: useCallback((claimId: string) => claims.find((claim) => claim.id === claimId), [claims]),

    /** Approver only: approve (claim moves to the next level) or reject (claim ends). */
    decideClaim: useCallback(
      (claimId: string, action: "approved" | "rejected", remarks: string) =>
        sendDecision({
          claimNumber: claimId,
          action: action === "approved" ? "APPROVED" : "REJECTED",
          remarks: remarks.trim(),
        }),
      [sendDecision],
    ),

    signIn: useCallback((session: AuthSession) => startSession(queryClient, session), [queryClient]),
    signOut: useCallback(() => {
      const token = tokenStorage.get();
      if (token) sendLogout(token); // revoke the token on the server
      endSession(queryClient);
    }, [queryClient, sendLogout]),

    theme,
    setTheme: useCallback(
      (next: ThemeMode) => {
        window.localStorage.setItem(THEME_KEY, next);
        queryClient.setQueryData(themeQueryKey, next);
      },
      [queryClient],
    ),
    weatherCity: auth?.location || "Pune",
  };
}
