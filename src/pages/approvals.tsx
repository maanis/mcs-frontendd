import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import {
  ClaimsTable,
  PaginationBar,
  SearchField,
  type ClaimItem,
} from "@/components/mcs-ui";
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

type LevelFilter = "all" | "1" | "2" | "3";
type SortOption = "oldest" | "newest" | "amount-desc" | "amount-asc";

const PAGE_SIZE = 6;

export default function ApprovalsPage() {
  const { claims, decideClaim } = useMCS();
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("all");
  const [sort, setSort] = useState<SortOption>("oldest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [query, levelFilter, sort]);

  const allPending = useMemo(
    () => claims.filter((c) => c.status === "Pending"),
    [claims],
  );

  const counts = useMemo(
    () => ({
      all: allPending.length,
      "1": allPending.filter((c) => (c.currentLevel ?? 1) === 1).length,
      "2": allPending.filter((c) => (c.currentLevel ?? 1) === 2).length,
      "3": allPending.filter((c) => (c.currentLevel ?? 1) >= 3).length,
    }),
    [allPending],
  );

  const queueValue = useMemo(
    () => allPending.reduce((sum, c) => sum + c.claimAmount, 0),
    [allPending],
  );

  const multiLevelCount = useMemo(
    () => allPending.filter((c) => c.requiredApprovalCount >= 2).length,
    [allPending],
  );

  const visible = useMemo(() => {
    const filtered = allPending.filter((c) => {
      const lvl = c.currentLevel ?? 1;
      const matchesLevel =
        levelFilter === "all" ||
        (levelFilter === "3" ? lvl >= 3 : lvl === Number(levelFilter));
      return matchesLevel && matchesQuery(c, query);
    });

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
  }, [allPending, levelFilter, query, sort]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(
    () => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [visible, page],
  );

  const visibleTotal = useMemo(
    () => visible.reduce((sum, c) => sum + c.claimAmount, 0),
    [visible],
  );

  const hasActiveFilters = levelFilter !== "all" || query.trim().length > 0;

  const resetFilters = () => {
    setLevelFilter("all");
    setQuery("");
    setSort("oldest");
    setPage(1);
  };

  const handleApprove = (claim: ClaimItem) => {
    decideClaim(claim.id, "approved", "");
    toast.success(`Claim ${claim.id} approved`, {
      description: `Level ${claim.currentLevel ?? 1} approval recorded.`,
    });
  };

  const handleReject = (claim: ClaimItem, reason: string) => {
    decideClaim(claim.id, "rejected", reason);
    toast.error(`Claim ${claim.id} rejected`, {
      description: reason,
    });
  };

  return (
    <AppShell
      title="Approvals"
      description="Review pending motor claims, approve eligible requests, or reject with remarks."
    >
      <div className="space-y-4">
        {/* Queue KPI Strip */}
        <section className="grid divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">
              Pending queue
            </p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {allPending.length}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Awaiting decision
            </p>
          </div>

          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">
              Pending value
            </p>
            <p className="mt-1.5 truncate text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatINR(queueValue)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Combined estimate
            </p>
          </div>

          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">
              Multi-level review
            </p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {multiLevelCount}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Require 2+ approval levels
            </p>
          </div>
        </section>

        {/* Unified Toolbar: Level Filter + Search + Sort */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={levelFilter}
            onValueChange={(value) => setLevelFilter(value as LevelFilter)}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid h-9 w-full grid-cols-4 bg-muted/60 p-1 lg:inline-flex lg:w-auto">
              {(
                [
                  { value: "all", label: "All" },
                  { value: "1", label: "Level 1" },
                  { value: "2", label: "Level 2" },
                  { value: "3", label: "Level 3+" },
                ] as const
              ).map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="gap-1.5 rounded-md px-2.5 text-xs data-[state=active]:shadow-sm"
                >
                  <span>{tab.label}</span>
                  <span className="rounded bg-background/80 px-1.5 py-px text-[10px] font-medium tabular-nums text-muted-foreground">
                    {counts[tab.value]}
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
                aria-label="Sort pending claims"
              >
                <ArrowUpDown className="size-3.5 text-muted-foreground" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="oldest" className="text-xs">
                  Oldest first (FIFO)
                </SelectItem>
                <SelectItem value="newest" className="text-xs">
                  Newest first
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

        {/* Result Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
          <p>
            Showing{" "}
            <span className="font-medium text-foreground">{visible.length}</span>{" "}
            of{" "}
            <span className="font-medium text-foreground">
              {allPending.length}
            </span>{" "}
            pending {allPending.length === 1 ? "claim" : "claims"}
            {visible.length > 0 && (
              <>
                {" "}
                · Value{" "}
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

        {/* Cards + Pagination */}
        <ClaimsTable
          claims={paginated}
          emptyTitle={hasActiveFilters ? "No matching claims" : "Queue is clear"}
          emptyDescription={
            hasActiveFilters
              ? "Try clearing your search or switching to another level tab."
              : "All pending motor claims have been reviewed."
          }
          onApprove={handleApprove}
          onReject={handleReject}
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