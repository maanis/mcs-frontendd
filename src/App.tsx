import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";

import { useMCS } from "@/lib/mcs-store";
import type { AppRole } from "@/lib/mcs-model";
import HomePage from "@/pages/home";
import LoginPage from "@/pages/login";
import SignupPage from "@/pages/signup";
import UserDashboard from "@/pages/user-dashboard";
import NewClaimPage from "@/pages/new-claim";
import MyClaimsPage from "@/pages/my-claims";
import ClaimDetailPage from "@/pages/claim-detail";
import ApproverDashboard from "@/pages/approver-dashboard";
import ApprovalsPage from "@/pages/approvals";
import HistoryPage from "@/pages/history";
import LimitsPage from "@/pages/limits";
import NotFoundPage from "@/pages/not-found";

const TITLES: Array<[string, string]> = [
  ["/login", "Sign in"],
  ["/signup", "Create account"],
  ["/user/dashboard", "Dashboard"],
  ["/user/new-claim", "Raise claim"],
  ["/user/claims", "My claims"],
  ["/claims", "Claim details"],
  ["/approver/dashboard", "Approver dashboard"],
  ["/approver/approvals", "Approvals"],
  ["/approver/history", "History"],
  ["/approver/limits", "Approval limits"],
];

function TitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = TITLES.find(([path]) => pathname === path || pathname.startsWith(`${path}/`));
    document.title = `${match ? `${match[1]} · ` : ""}MCS | Motor Claim System`;
  }, [pathname]);
  return null;
}

/** Gate a section of the app behind mock sign-in, and by role. */
function RequireRole({ role }: { role: AppRole }) {
  const { auth, ready } = useMCS();
  const location = useLocation();
  if (!ready) return null;
  if (!auth) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (auth.role !== role) {
    return <Navigate to={auth.role === "approver" ? "/approver/dashboard" : "/user/dashboard"} replace />;
  }
  return <Outlet />;
}

function RequireAuth() {
  const { auth, ready } = useMCS();
  const location = useLocation();
  if (!ready) return null;
  if (!auth) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function App() {
  return (
    <>
      <TitleSync />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/user" element={<RequireRole role="user" />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<UserDashboard />} />
          <Route path="new-claim" element={<NewClaimPage />} />
          <Route path="claims" element={<MyClaimsPage />} />
        </Route>
        <Route path="/approver" element={<RequireRole role="approver" />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<ApproverDashboard />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="limits" element={<LimitsPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="/claims/:id" element={<ClaimDetailPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
