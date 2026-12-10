import { Link } from "react-router";
import { ShieldCheck, UserPlus, Users } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ClaimsOverview } from "@/components/claims-overview";
import { StatCard } from "@/components/mcs-ui";
import { Button } from "@/components/ui/button";
import { useApproversQuery, useUsersQuery } from "@/lib/api/admin";
import { useApprovalLimitsQuery } from "@/lib/api/limits";
import { DEFAULT_LIMITS, levelRangeLabel } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

/** ADMIN dashboard: totals for people + an overview of every claim. */
export default function AdminDashboard() {
  const { claims } = useMCS();
  const users = useUsersQuery();
  const approvers = useApproversQuery();
  const limits = useApprovalLimitsQuery().data ?? DEFAULT_LIMITS;

  const approversAt = (level: number) => (approvers.data ?? []).filter((a) => a.approverLevel === level).length;

  return (
    <AppShell
      title="Admin dashboard"
      description="Every claim in the system, plus the users and approvers you manage."
      actions={
        <Button asChild>
          <Link to="/admin/users">
            <UserPlus />
            Manage users
          </Link>
        </Button>
      }
    >
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Users" value={users.data?.length ?? "–"} detail="Registered claimants" icon={Users} />
          <StatCard label="Level 1 approvers" value={approvers.data ? approversAt(1) : "–"} detail={levelRangeLabel(1, limits)} icon={ShieldCheck} tone="blue" />
          <StatCard label="Level 2 approvers" value={approvers.data ? approversAt(2) : "–"} detail={levelRangeLabel(2, limits)} icon={ShieldCheck} tone="amber" />
          <StatCard label="Level 3 approvers" value={approvers.data ? approversAt(3) : "–"} detail={levelRangeLabel(3, limits)} icon={ShieldCheck} tone="red" />
        </section>

        <ClaimsOverview
          claims={claims}
          recentTitle="Latest claims"
          recentLink={{ to: "/admin/claims", label: "All claims" }}
        />
      </div>
    </AppShell>
  );
}
