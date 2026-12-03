import { Link, useNavigate } from "react-router";
import { FilePlus2 } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ClaimsBanner } from "@/components/claims-banner";
import { ClaimsOverview } from "@/components/claims-overview";
import { Button } from "@/components/ui/button";
import { useMCS } from "@/lib/mcs-store";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function UserDashboard() {
  const { auth, claims } = useMCS();
  const navigate = useNavigate();

  const username =
    auth?.email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? "there";

  const pendingCount = claims.filter((c) => c.status === "Pending").length;

  return (
    <AppShell
      title={`${getGreeting()}, ${username}`}
      description={
        pendingCount > 0
          ? `You have ${pendingCount} pending ${pendingCount === 1 ? "claim" : "claims"} currently in review.`
          : "All your submitted motor claims are up to date."
      }
      actions={
        <Button size="sm" className="h-8 gap-1.5 rounded-lg text-xs" asChild>
          <Link to="/user/new-claim">
            <FilePlus2 className="size-3.5" />
            Raise claim
          </Link>
        </Button>
      }
    >
      <div className="space-y-5">
        <ClaimsBanner onReviewClick={() => void navigate("/user/claims")} />
        <ClaimsOverview
          claims={claims}
          recentTitle="Recent claims"
          recentLink={{ to: "/user/claims", label: "View all" }}
          recentLimit={2}
        />
      </div>
    </AppShell>
  );
}