import { useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { ClaimsTable, PaginationBar, SearchField } from "@/components/mcs-ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { matchesQuery } from "@/lib/claim-search";
import { useMCS } from "@/lib/mcs-store";

type StatusFilter = "all" | "Pending" | "Approved" | "Rejected";

const PAGE_SIZE = 6;

/** ADMIN: every claim (GET /api/admin/claims). Read-only – admins do not approve. */
export default function AdminClaimsPage() {
  const { claims } = useMCS();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [query, status]);

  const visible = useMemo(
    () => claims.filter((c) => (status === "all" || c.status === status) && matchesQuery(c, query)),
    [claims, status, query],
  );
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AppShell title="All claims" description="Search and review every claim raised in the system.">
      <div className="space-y-4">
        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Showing <span className="font-medium text-foreground">{visible.length}</span> of{" "}
            <span className="font-medium text-foreground">{claims.length}</span> claims
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchField value={query} onChange={setQuery} placeholder="Search ID, vehicle, owner..." />
            <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <SelectTrigger className="h-9 w-full text-xs sm:w-[150px]" aria-label="Filter by status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All statuses</SelectItem>
                <SelectItem value="Pending" className="text-xs">Pending</SelectItem>
                <SelectItem value="Approved" className="text-xs">Approved</SelectItem>
                <SelectItem value="Rejected" className="text-xs">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <ClaimsTable
          claims={paginated}
          emptyTitle="No claims found"
          emptyDescription="Claims raised by users will appear here."
        />

        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={visible.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
