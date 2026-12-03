import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowUpDown, FilePlus2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ImportClaimsDialog } from "@/components/import-dialog";
import {
  ClaimsTable,
  LoadingRows,
  PaginationBar,
  SearchField,
  type ClaimItem,
} from "@/components/mcs-ui";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { matchesQuery } from "@/lib/claim-search";
import { formatINR } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

type StatusFilter = "all" | "Pending" | "Approved" | "Rejected";
type SortOption = "newest" | "oldest" | "amount-desc" | "amount-asc";

const PAGE_SIZE = 6;

export default function MyClaimsPage() {
  const { claims, ready } = useMCS();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setLoading(false), 200);
    return () => window.clearTimeout(timer);
  }, [ready]);

  // Reset to page 1 whenever filters or sort change
  useEffect(() => {
    setPage(1);
  }, [filter, query, sort]);

  const counts = useMemo(
    () => ({
      all: claims.length,
      Pending: claims.filter((c) => c.status === "Pending").length,
      Approved: claims.filter((c) => c.status === "Approved").length,
      Rejected: claims.filter((c) => c.status === "Rejected").length,
    }),
    [claims],
  );

  const visible = useMemo(() => {
    const filtered = claims.filter(
      (c) => (filter === "all" || c.status === filter) && matchesQuery(c, query),
    );
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return a.submittedAt.localeCompare(b.submittedAt);
        case "amount-desc":
          return b.claimAmount - a.claimAmount;
        case "amount-asc":
          return a.claimAmount - b.claimAmount;
        case "newest":
        default:
          return b.submittedAt.localeCompare(a.submittedAt);
      }
    });
  }, [claims, filter, query, sort]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(
    () => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [visible, page],
  );

  const visibleTotal = useMemo(
    () => visible.reduce((sum, c) => sum + c.claimAmount, 0),
    [visible],
  );

  const hasActiveFilters = filter !== "all" || query.trim().length > 0;

  const resetFilters = () => {
    setFilter("all");
    setQuery("");
    setSort("newest");
    setPage(1);
  };

  const handleApprove = (claim: ClaimItem) => {
    setActionLoadingId(claim.id);
    // Replace with your store action, e.g.: approveClaim(claim.id)
    toast.success(`Claim ${claim.id} approved`);
    setActionLoadingId(null);
  };

  const handleReject = (claim: ClaimItem, reason: string) => {
    setActionLoadingId(claim.id);
    // Replace with your store action, e.g.: rejectClaim(claim.id, reason)
    toast.error(`Claim ${claim.id} rejected`, { description: reason });
    setActionLoadingId(null);
  };

  return (
    <AppShell
      title="My claims"
      description="Search, filter, and track every motor claim you have raised."
      actions={
        <div className="flex items-center gap-2">
          <ImportClaimsDialog />
          <Button size="sm" className="h-8 gap-1.5 rounded-lg text-xs" asChild>
            <Link to="/user/new-claim">
              <FilePlus2 className="size-3.5" />
              Raise claim
            </Link>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Toolbar: Status Tabs + Search + Sort */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value as StatusFilter)}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid h-9 w-full grid-cols-4 bg-muted/60 p-1 lg:inline-flex lg:w-auto">
              {(["all", "Pending", "Approved", "Rejected"] as const).map((tab) => (
                <TabsTrigger
                  key={tab}
                  value={tab}
                  className="gap-1.5 rounded-md px-2.5 text-xs data-[state=active]:shadow-sm"
                >
                  <span>{tab === "all" ? "All" : tab}</span>
                  <span className="rounded bg-background/80 px-1.5 py-px text-[10px] font-medium tabular-nums text-muted-foreground">
                    {counts[tab]}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="Search ID, vehicle, owner..."
            />
            <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
              <SelectTrigger
                className="h-9 w-full gap-1.5 text-xs sm:w-[165px]"
                aria-label="Sort claims"
              >
                <ArrowUpDown className="size-3.5 text-muted-foreground" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest" className="text-xs">
                  Newest first
                </SelectItem>
                <SelectItem value="oldest" className="text-xs">
                  Oldest first
                </SelectItem>
                <SelectItem value="amount-desc" className="text-xs">
                  Highest amount
                </SelectItem>
                <SelectItem value="amount-asc" className="text-xs">
                  Lowest amount
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Result Summary Bar */}
        {!loading && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <p>
              Showing{" "}
              <span className="font-medium text-foreground">{visible.length}</span>{" "}
              of{" "}
              <span className="font-medium text-foreground">{claims.length}</span>{" "}
              {claims.length === 1 ? "claim" : "claims"}
              {visible.length > 0 && (
                <>
                  {" "}
                  · Total{" "}
                  <span className="font-medium tabular-nums text-foreground">
                    {formatINR(visibleTotal)}
                  </span>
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
        )}

        {/* Card Grid */}
        {loading ? (
          <LoadingRows rows={4} />
        ) : (
          <>
            <ClaimsTable
              claims={paginated}
              onApprove={handleApprove}
              onReject={handleReject}
              actionLoadingId={actionLoadingId}
              emptyTitle={hasActiveFilters ? "No matching claims" : "No claims yet"}
              emptyDescription={
                hasActiveFilters
                  ? "Try clearing your search or switching to another status tab."
                  : "Raise your first motor claim to start tracking its approval."
              }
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
          </>
        )}
      </div>
    </AppShell>
  );
}