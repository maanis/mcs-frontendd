import { useState } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Search,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatINR,
  requiredApprovalLabel,
  type Claim,
  type ClaimStatus,
} from "@/lib/mcs-model";

export type ClaimItem = Claim & {
  location?: string;
  incidentDate?: string;
  description?: string;
};

const REJECT_PRESETS = [
  "Incomplete or unclear documents",
  "Policy not active on incident date",
  "Claim amount exceeds coverage limit",
  "Damage inconsistent with incident details",
];

export function StatusBadge({ status }: { status: ClaimStatus }) {
  const theme =
    status === "Approved"
      ? "approved"
      : status === "Rejected"
        ? "rejected"
        : "pending";

  const dotTone =
    status === "Approved"
      ? "bg-emerald-600"
      : status === "Rejected"
        ? "bg-destructive"
        : "bg-amber-600";

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border-transparent px-2 py-0.5 text-[11px] font-medium",
        `status-${theme}`,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dotTone)} aria-hidden="true" />
      {status}
    </Badge>
  );
}

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "teal",
  delay = 0,
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon: typeof FileText;
  tone?: "teal" | "blue" | "amber" | "red";
  delay?: number;
}) {
  const tones = {
    teal: "bg-muted text-foreground",
    blue: "bg-chart-2/15 text-chart-2",
    amber: "bg-chart-4/15 text-chart-4",
    red: "bg-destructive/10 text-destructive",
  };

  return (
    <div
      className="page-enter rounded-xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-border"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 truncate text-xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
            {value}
          </p>
          {detail && (
            <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
              {detail}
            </p>
          )}
        </div>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg",
            tones[tone],
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "Search claims",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full sm:w-[240px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-9 pl-8 pr-8 text-[13px]"
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon: Icon = FileText,
}: {
  title: string;
  description: string;
  icon?: typeof FileText;
}) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 px-5 py-10 text-center">
      <span className="mb-3 grid size-10 place-items-center rounded-lg bg-background text-muted-foreground ring-1 ring-border/70">
        <Icon className="size-4" />
      </span>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-[220px] w-full rounded-xl" />
      ))}
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-2.5 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <p className="text-muted-foreground">
        Showing{" "}
        <span className="font-medium tabular-nums text-foreground">
          {start}–{end}
        </span>{" "}
        of{" "}
        <span className="font-medium tabular-nums text-foreground">
          {totalItems}
        </span>
      </p>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 rounded-md px-2 text-xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="size-3.5" />
          Prev
        </Button>

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "grid size-7 place-items-center rounded-md text-xs font-medium tabular-nums transition-colors",
                p === page
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {p}
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 rounded-md px-2 text-xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function ClaimsTable({
  claims,
  emptyTitle = "No claims found",
  emptyDescription = "Try adjusting your search or filters.",
  onApprove,
  onReject,
  actionLoadingId,
}: {
  claims: ClaimItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  onApprove?: (claim: ClaimItem) => void;
  onReject?: (claim: ClaimItem, reason: string) => void;
  actionLoadingId?: string | null;
}) {
  const [rejectTarget, setRejectTarget] = useState<ClaimItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const closeRejectModal = () => {
    setRejectTarget(null);
    setRejectReason("");
    setRejectError("");
  };

  const confirmReject = () => {
    if (!rejectTarget || !onReject) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 10) {
      setRejectError("Please provide a clear reason (at least 10 characters).");
      return;
    }
    onReject(rejectTarget, trimmed);
    closeRejectModal();
  };

  if (!claims.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {claims.map((claim) => {
          const isPending = claim.status === "Pending";
          const isBusy = actionLoadingId === claim.id;
          const currentLevel = claim.currentLevel ?? 1;
          const totalLevels = Math.max(1, claim.requiredApprovalCount);
          const reviewLabel = isPending
            ? `L${currentLevel} of ${totalLevels}`
            : requiredApprovalLabel(totalLevels);

          return (
            <article
              key={claim.id}
              className="group flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 hover:border-foreground/20 hover:shadow-sm"
            >
              <div>
                {/* Header: Claim ID & Status */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                      {claim.id}
                    </span>
                    {isPending && totalLevels > 1 && (
                      <div
                        className="flex items-center gap-1"
                        title={`Level ${currentLevel} of ${totalLevels}`}
                      >
                        {Array.from({ length: totalLevels }, (_, idx) => (
                          <span
                            key={idx}
                            className={cn(
                              "h-1.5 w-3 rounded-full transition-colors",
                              idx + 1 < currentLevel
                                ? "bg-primary"
                                : idx + 1 === currentLevel
                                  ? "bg-amber-500"
                                  : "bg-muted",
                            )}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <StatusBadge status={claim.status} />
                </div>

                {/* Owner & Vehicle */}
                <div className="mt-3">
                  <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                    {claim.ownerName}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    <span className="font-mono text-[11px] text-foreground/80">
                      {claim.vehicleNo}
                    </span>
                    {claim.location ? ` · ${claim.location}` : ""}
                  </p>
                </div>

                {/* Inset Metric Strip */}
                <div className="mt-3.5 grid grid-cols-3 divide-x divide-border/70 rounded-xl border border-border/60 bg-muted/30 py-2.5">
                  <div className="px-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Amount
                    </p>
                    <p className="mt-1 truncate text-[13px] font-semibold tabular-nums text-foreground">
                      {formatINR(claim.claimAmount)}
                    </p>
                  </div>
                  <div className="px-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Review
                    </p>
                    <p className="mt-1 truncate text-[13px] font-semibold text-foreground">
                      {reviewLabel}
                    </p>
                  </div>
                  <div className="px-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {claim.incidentDate ? "Incident" : "Submitted"}
                    </p>
                    <p className="mt-1 truncate text-[13px] font-semibold text-foreground">
                      {formatDate(claim.incidentDate ?? claim.submittedAt)}
                    </p>
                  </div>
                </div>

                {/* Summary */}
                {claim.description && (
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {claim.description}
                  </p>
                )}
              </div>

              {/* Footer Actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1 rounded-lg px-2.5 text-xs text-muted-foreground hover:text-foreground"
                  asChild
                >
                  <Link to={`/claims/${claim.id}`}>
                    View details
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>

                {isPending && (onReject || onApprove) && (
                  <div className="flex items-center gap-1.5">
                    {onReject && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setRejectTarget(claim)}
                        className="h-8 rounded-lg border-destructive/30 px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        Reject
                      </Button>
                    )}
                    {onApprove && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => onApprove(claim)}
                        className="h-8 rounded-lg bg-primary px-3 text-xs text-primary-foreground hover:bg-primary/90"
                      >
                        <Check className="mr-1 size-3.5" />
                        Approve
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Rejection Reason Modal */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) closeRejectModal();
        }}
      >
        {rejectTarget && (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">
                Reject claim {rejectTarget.id}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {rejectTarget.ownerName} · {rejectTarget.vehicleNo} ·{" "}
                {formatINR(rejectTarget.claimAmount)}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-1">
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                  Quick reasons
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {REJECT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setRejectReason(preset);
                        setRejectError("");
                      }}
                      className={cn(
                        "rounded-md border px-2 py-1 text-[11px] transition-colors",
                        rejectReason === preset
                          ? "border-destructive/50 bg-destructive/10 text-destructive"
                          : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reject-reason"
                  className="text-xs font-medium text-foreground"
                >
                  Reason for rejection
                </label>
                <Textarea
                  id="reject-reason"
                  rows={3}
                  maxLength={300}
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError("");
                  }}
                  placeholder="Explain why this claim is being rejected..."
                  className="resize-none text-[13px]"
                />
                <div className="flex items-center justify-between text-[11px]">
                  {rejectError ? (
                    <span className="flex items-center gap-1 text-destructive">
                      <AlertCircle className="size-3" />
                      {rejectError}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Min 10 characters required
                    </span>
                  )}
                  <span className="tabular-nums text-muted-foreground">
                    {rejectReason.length}/300
                  </span>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={closeRejectModal}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-8 text-xs"
                disabled={rejectReason.trim().length < 10}
                onClick={confirmReject}
              >
                Confirm rejection
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}