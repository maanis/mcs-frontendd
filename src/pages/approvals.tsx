import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ClaimsTable, PaginationBar, SearchField, type ClaimItem } from "@/components/mcs-ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { matchesQuery } from "@/lib/claim-search";
import { formatINR } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

type SortOption = "oldest" | "newest" | "amount-desc" | "amount-asc";

const PAGE_SIZE = 6;

/** Approval queue: only claims that are waiting on THIS approver's level. */
export default function ApprovalsPage() {
  const { claims, decideClaim, auth } = useMCS();
  const level = auth?.approverLevel ?? null;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("oldest");
  const [page, setPage] = useState(1);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [query, sort]);

  // pending AND waiting on my level (claims I already approved wait on the next level, so they are hidden here)
  const allPending = useMemo(
    () => claims.filter((c) => c.status === "Pending" && c.currentLevel === level),
    [claims, level],
  );

  const queueValue = useMemo(() => allPending.reduce((sum, c) => sum + c.claimAmount, 0), [allPending]);
  const multiLevelCount = useMemo(() => allPending.filter((c) => c.requiredApprovalCount >= 2).length, [allPending]);

  const visible = useMemo(() => {
    const filtered = allPending.filter((c) => matchesQuery(c, query));
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "newest":
          return b.submittedAt.localeCompare(a.submittedAt);
        case "amount-desc":
          return b.claimAmount - a.claimAmount;
        case "amount-asc":
          return a.claimAmount - b.claimAmount;
        case "oldest":
        default:
          return a.submittedAt.localeCompare(b.submittedAt);
      }
    });
  }, [allPending, query, sort]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(() => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [visible, page]);
  const visibleTotal = useMemo(() => visible.reduce((sum, c) => sum + c.claimAmount, 0), [visible]);
  const hasActiveFilters = query.trim().length > 0;

  const resetFilters = () => {
    setQuery("");
    setSort("oldest");
    setPage(1);
  };

  /** Calls POST /api/approver/claims/{id}/decision. */
  const decide = async (claim: ClaimItem, action: "approved" | "rejected", remarks: string) => {
    setActionLoadingId(claim.id);
    try {
      const updated = await decideClaim(claim.id, action, remarks);
      if (action === "rejected") {
        toast.error(`Claim ${claim.id} rejected`, { description: remarks });
      } else if (updated.status === "Approved") {
        toast.success(`Claim ${claim.id} fully approved`);
      } else {
        toast.success(`Claim ${claim.id} approved`, {
          description: `Moved to level ${updated.currentLevel} for the next approval.`,
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the decision");
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <AppShell
      title="Approvals"
      description={`Level ${level ?? "-"} queue · approve to send the claim to the next level, or reject to close it.`}
    >
      <div className="space-y-4">
        <section className="grid divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">Waiting for you</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">{allPending.length}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Level {level ?? "-"} decisions</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">Pending value</p>
            <p className="mt-1.5 truncate text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatINR(queueValue)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Combined estimate</p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">Multi-level claims</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">{multiLevelCount}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Need 2+ approval levels</p>
          </div>
        </section>

        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:flex-row sm:items-center sm:justify-end">
          <SearchField value={query} onChange={setQuery} placeholder="Search ID, vehicle, owner..." />
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="h-9 w-full gap-1.5 text-xs sm:w-[165px]" aria-label="Sort pending claims">
              <ArrowUpDown className="size-3.5 text-muted-foreground" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="oldest" className="text-xs">Oldest first (FIFO)</SelectItem>
              <SelectItem value="newest" className="text-xs">Newest first</SelectItem>
              <SelectItem value="amount-desc" className="text-xs">Highest amount</SelectItem>
              <SelectItem value="amount-asc" className="text-xs">Lowest amount</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
          <p>
            Showing <span className="font-medium text-foreground">{visible.length}</span> of{" "}
            <span className="font-medium text-foreground">{allPending.length}</span> pending{" "}
            {allPending.length === 1 ? "claim" : "claims"}
            {visible.length > 0 && (
              <>
                {" "}· Value <span className="font-medium tabular-nums text-foreground">{formatINR(visibleTotal)}</span>
              </>
            )}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <RotateCcw className="size-3" />
              Reset filters
            </button>
          )}
        </div>

        <ClaimsTable
          claims={paginated}
          emptyTitle={hasActiveFilters ? "No matching claims" : "Queue is clear"}
          emptyDescription={
            hasActiveFilters
              ? "Try clearing your search."
              : "No claims are waiting on your approval level right now."
          }
          actionLoadingId={actionLoadingId}
          onApprove={(claim) => void decide(claim, "approved", "")}
          onReject={(claim, reason) => void decide(claim, "rejected", reason)}
        />

        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={visible.length}
          pageSize={PAGE_SIZE}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    </AppShell>
  );
}
