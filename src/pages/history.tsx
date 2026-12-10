import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, RotateCcw } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import {
  ClaimsTable,
  PaginationBar,
  SearchField,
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

type HistoryFilter = "all" | "Approved" | "Rejected";
type SortOption = "newest" | "oldest" | "amount-desc" | "amount-asc";

const PAGE_SIZE = 6;

export default function HistoryPage() {
  const { claims, auth } = useMCS();
  const level = auth?.approverLevel ?? null;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [query, filter, sort]);

  // claims this approver level has already decided (approved -> moved on, or rejected)
  const allDecided = useMemo(
    () => claims.filter((c) => c.approvals.some((a) => a.level === level)),
    [claims, level],
  );

  const stats = useMemo(() => {
    const approved = allDecided.filter((c) => c.status === "Approved");
    const rejected = allDecided.filter((c) => c.status === "Rejected");
    const total = allDecided.length;

    const approvedValue = approved.reduce((sum, c) => sum + c.claimAmount, 0);
    const rejectedValue = rejected.reduce((sum, c) => sum + c.claimAmount, 0);
    const approvalRate =
      total > 0 ? Math.round((approved.length / total) * 100) : 0;

    return {
      total,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      approvedValue,
      rejectedValue,
      approvalRate,
    };
  }, [allDecided]);

  const counts = {
    all: stats.total,
    Approved: stats.approvedCount,
    Rejected: stats.rejectedCount,
  };

  const visible = useMemo(() => {
    const filtered = allDecided.filter(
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
  }, [allDecided, filter, query, sort]);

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

  return (
    <AppShell
      title="History"
      description="Claims you have approved or rejected at your level."
    >
      <div className="space-y-4">
        {/* Decision Summary Strip */}
        <section className="grid divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground">
              Total decided
            </p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {stats.total}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {stats.approvalRate}% approval rate
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              <span>Approved</span>
            </div>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {stats.approvedCount}
            </p>
            <p className="mt-0.5 truncate text-[11px] tabular-nums text-primary">
              {formatINR(stats.approvedValue)} settled
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-destructive" />
              <span>Rejected</span>
            </div>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {stats.rejectedCount}
            </p>
            <p className="mt-0.5 truncate text-[11px] tabular-nums text-muted-foreground">
              {formatINR(stats.rejectedValue)} declined
            </p>
          </div>
        </section>

        {/* Unified Toolbar: Status Tabs + Search + Sort */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value as HistoryFilter)}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid h-9 w-full grid-cols-3 bg-muted/60 p-1 lg:inline-flex lg:w-auto">
              {(["all", "Approved", "Rejected"] as const).map((tab) => (
                <TabsTrigger
                  key={tab}
                  value={tab}
                  className="gap-1.5 rounded-md px-3 text-xs data-[state=active]:shadow-sm"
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
                aria-label="Sort decided claims"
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

        {/* Result Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
          <p>
            Showing{" "}
            <span className="font-medium text-foreground">{visible.length}</span>{" "}
            of{" "}
            <span className="font-medium text-foreground">{stats.total}</span>{" "}
            decided {stats.total === 1 ? "claim" : "claims"}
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
          emptyTitle={hasActiveFilters ? "No matching decisions" : "No decisions yet"}
          emptyDescription={
            hasActiveFilters
              ? "Try clearing your search or switching status tabs."
              : "Approved and rejected claims will appear here."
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
      </div>
    </AppShell>
  );
}