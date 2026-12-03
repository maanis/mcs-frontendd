import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  createSeedClaims,
  DEFAULT_LIMITS,
  requiredApprovalCount,
  type AppRole,
  type ApprovalLimits,
  type ApprovalRecord,
  type Claim,
  type ClaimDocument,
  type ClaimFormValues,
} from "@/lib/mcs-model";

const CLAIMS_KEY = "mcs-claims-v1";
const SESSION_KEY = "mcs-session-v1";
const LIMITS_KEY = "mcs-limits-v1";
const THEME_KEY = "mcs-theme-v1";

export type AuthSession = { email: string; role: AppRole };
export type ThemeMode = "light" | "dark";
type NewClaimDocument = ClaimDocument & { file?: File };

type MCSContextValue = {
  ready: boolean;
  claims: Claim[];
  limits: ApprovalLimits;
  auth: AuthSession | null;
  theme: ThemeMode;
  weatherCity: string;
  setWeatherCity: (city: string) => void;
  setTheme: (theme: ThemeMode) => void;
  signIn: (session: AuthSession) => void;
  signOut: () => void;
  switchRole: () => void;
  addClaim: (values: ClaimFormValues, documents: NewClaimDocument[]) => Claim;
  decideClaim: (claimId: string, action: "approved" | "rejected", remarks: string) => void;
  updateLimits: (limits: ApprovalLimits) => void;
  getClaim: (claimId: string) => Claim | undefined;
  importClaims: (rows: Array<{ values: ClaimFormValues; documents?: NewClaimDocument[] }>) => string[];
};

const MCSContext = createContext<MCSContextValue | null>(null);

function readJSON<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function MCSProvider({ children }: { children: ReactNode }) {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [limits, setLimits] = useState<ApprovalLimits>(DEFAULT_LIMITS);
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [weatherCity, setWeatherCity] = useState("Pune");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setClaims(readJSON<Claim[]>(CLAIMS_KEY, createSeedClaims()));
    setLimits(readJSON<ApprovalLimits>(LIMITS_KEY, DEFAULT_LIMITS));
    setAuth(readJSON<AuthSession | null>(SESSION_KEY, null));
    setThemeState(readJSON<ThemeMode>(THEME_KEY, "light"));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(CLAIMS_KEY, JSON.stringify(claims));
  }, [claims, ready]);

  useEffect(() => {
    if (!ready) return;
    if (auth) window.localStorage.setItem(SESSION_KEY, JSON.stringify(auth));
    else window.localStorage.removeItem(SESSION_KEY);
  }, [auth, ready]);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(LIMITS_KEY, JSON.stringify(limits));
  }, [limits, ready]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  }, [theme, ready]);

  const signIn = useCallback((session: AuthSession) => setAuth(session), []);
  const signOut = useCallback(() => setAuth(null), []);
  const switchRole = useCallback(() => {
    setAuth((current) => current ? { ...current, role: current.role === "user" ? "approver" : "user" } : current);
  }, []);
  const setTheme = useCallback((nextTheme: ThemeMode) => setThemeState(nextTheme), []);
  const getClaim = useCallback((claimId: string) => claims.find((claim) => claim.id === claimId), [claims]);

  const addClaim = useCallback((values: ClaimFormValues, documents: NewClaimDocument[]) => {
    const currentYear = new Date().getFullYear();
    const prefix = `MCS-${currentYear}-`;
    const lastNumber = claims.reduce((max, claim) => {
      const match = claim.id.startsWith(prefix) ? Number(claim.id.slice(prefix.length)) : 0;
      return Number.isFinite(match) ? Math.max(max, match) : max;
    }, 0);
    const requiredCount = requiredApprovalCount(values.claimAmount, limits);
    const claim: Claim = {
      ...values,
      id: `${prefix}${String(lastNumber + 1).padStart(4, "0")}`,
      status: "Pending",
      currentLevel: 1,
      requiredApprovalCount: requiredCount,
      submittedAt: new Date().toISOString(),
      documents: documents.map(({ name, type, size, category }) => ({ name, type, size, category })),
      approvals: [],
    };
    setClaims((previous) => [claim, ...previous]);
    return claim;
  }, [claims, limits]);

  const decideClaim = useCallback((claimId: string, action: "approved" | "rejected", remarks: string) => {
    const actor = auth?.email.split("@")[0]?.replace(/[._-]/g, " ") || "Claims Approver";
    setClaims((previous) => previous.map((claim) => {
      if (claim.id !== claimId || claim.status !== "Pending" || !claim.currentLevel) return claim;
      const approval: ApprovalRecord = {
        level: claim.currentLevel,
        action,
        actor,
        remarks: remarks.trim(),
        at: new Date().toISOString(),
      };
      if (action === "rejected") {
        return { ...claim, status: "Rejected", currentLevel: null, approvals: [...claim.approvals, approval] };
      }
      const isFinal = claim.currentLevel >= claim.requiredApprovalCount;
      return {
        ...claim,
        status: isFinal ? "Approved" : "Pending",
        currentLevel: isFinal ? null : (claim.currentLevel + 1) as 1 | 2 | 3,
        approvals: [...claim.approvals, approval],
      };
    }));
  }, [auth]);

  const updateLimits = useCallback((nextLimits: ApprovalLimits) => setLimits(nextLimits), []);
  const importClaims = useCallback((rows: Array<{ values: ClaimFormValues; documents?: NewClaimDocument[] }>) => {
    const imported = rows.map(({ values, documents = [] }) => addClaim(values, documents));
    return imported.map((claim) => claim.id);
  }, [addClaim]);

  const value = useMemo<MCSContextValue>(() => ({
    ready,
    claims,
    limits,
    auth,
    theme,
    weatherCity,
    setWeatherCity,
    setTheme,
    signIn,
    signOut,
    switchRole,
    addClaim,
    decideClaim,
    updateLimits,
    getClaim,
    importClaims,
  }), [ready, claims, limits, auth, theme, weatherCity, setTheme, signIn, signOut, switchRole, addClaim, decideClaim, updateLimits, getClaim, importClaims]);

  return <MCSContext.Provider value={value}>{children}</MCSContext.Provider>;
}

export function useMCS() {
  const context = useContext(MCSContext);
  if (!context) throw new Error("useMCS must be used within MCSProvider");
  return context;
}