import { Link } from "react-router";
import { ClipboardCheck } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ClaimsOverview } from "@/components/claims-overview";
import { Button } from "@/components/ui/button";
import { useMCS } from "@/lib/mcs-store";

export default function ApproverDashboard() {
  const { claims, auth } = useMCS();
  const level = auth?.approverLevel ?? null;
  // only claims this level has to act on or has already decided
  const mine = claims.filter((c) => c.currentLevel === level || c.approvals.some((a) => a.level === level));
  return (
    <AppShell
      title="Approver dashboard"
      description={`Level ${level ?? "-"} approver · claims waiting for your decision and your recent decisions.`}
      actions={<Button asChild><Link to="/approver/approvals"><ClipboardCheck />Review queue</Link></Button>}
    >
      <ClaimsOverview claims={mine} recentTitle="Latest claims" recentLink={{ to: "/approver/approvals", label: "Open approvals" }} />
    </AppShell>
  );
}
