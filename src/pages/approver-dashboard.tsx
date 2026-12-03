import { Link } from "react-router";
import { ClipboardCheck } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ClaimsOverview } from "@/components/claims-overview";
import { Button } from "@/components/ui/button";
import { useMCS } from "@/lib/mcs-store";

export default function ApproverDashboard() {
  const { claims } = useMCS();
  return (
    <AppShell
      title="Approver dashboard"
      description="Review the approval queue and recent decisions."
      actions={<Button asChild><Link to="/approver/approvals"><ClipboardCheck />Review queue</Link></Button>}
    >
      <ClaimsOverview claims={claims} recentTitle="Latest claims" recentLink={{ to: "/approver/approvals", label: "Open approvals" }} />
    </AppShell>
  );
}
