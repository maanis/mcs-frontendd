import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  FileText,
  ImageIcon,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { AuthenticatedImage } from "@/components/authenticated-image";
import { EmptyState, StatusBadge } from "@/components/mcs-ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatDate, formatINR, requiredApprovalLabel } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

const REJECT_PRESETS = [
  "Incomplete or unclear documents",
  "Policy inactive on incident date",
  "Amount exceeds coverage limit",
  "Damage inconsistent with incident",
];

function CopyableValue({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!value) return;
    void navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="group min-w-0">
      <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex items-center gap-1.5">
        <span
          className={cn(
            "truncate text-[13px] font-medium text-foreground",
            mono && "font-mono text-xs",
          )}
        >
          {value || "—"}
        </span>
        {value && (
          <button
            type="button"
            onClick={handleCopy}
            title={`Copy ${label.toLowerCase()}`}
            aria-label={`Copy ${label}`}
            className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
          >
            {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
          </button>
        )}
      </dd>
    </div>
  );
}

function formatSize(bytes: number) {
  return bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

export default function ClaimDetailPage() {
  const { id } = useParams();
  const { auth, getClaim, decideClaim, ready, claimsLoading } = useMCS();
  const [deciding, setDeciding] = useState(false);

  const [rejectMode, setRejectMode] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const claim = id ? getClaim(id) : undefined;
  const isApprover = auth?.role === "approver";
  const backTo =
    auth?.role === "admin" ? "/admin/claims" : isApprover ? "/approver/approvals" : "/user/claims";

  if (!ready || (claimsLoading && !claim)) return null;

  if (!claim) {
    return (
      <AppShell
        title="Claim not found"
        actions={
          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <Link to={backTo}>
              <ArrowLeft className="size-3.5" />
              Back to claims
            </Link>
          </Button>
        }
      >
        <EmptyState
          title="We couldn't find that claim"
          description="It may have been removed or the link is incorrect."
        />
      </AppShell>
    );
  }

  // only the approver whose level the claim is waiting on can decide (admins and users see it read-only)
  const canDecide =
    isApprover && claim.status === "Pending" && claim.currentLevel === auth?.approverLevel;
  const totalLevels = Math.max(1, claim.requiredApprovalCount);
  const currentLevel = claim.currentLevel ?? 1;

  const openRejectForm = () => {
    setRejectMode(true);
    setRemarksError("");
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  const submitDecision = async (action: "approved" | "rejected", text: string) => {
    setDeciding(true);
    try {
      const updated = await decideClaim(claim.id, action, text);
      setRemarks("");
      setRejectMode(false);
      if (action === "rejected") {
        toast.error("Claim rejected", { description: text });
      } else if (updated.status === "Approved") {
        toast.success("Claim fully approved");
      } else {
        toast.success("Approval recorded", {
          description: `Moved to level ${updated.currentLevel}.`,
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the decision");
    } finally {
      setDeciding(false);
    }
  };

  const handleApprove = () => {
    setRemarksError("");
    void submitDecision("approved", remarks.trim());
  };

  const handleConfirmReject = () => {
    const trimmed = remarks.trim();
    if (trimmed.length < 10) {
      setRemarksError("Please provide a reason (at least 10 characters).");
      textareaRef.current?.focus();
      return;
    }
    setRemarksError("");
    void submitDecision("rejected", trimmed);
  };

  return (
    <AppShell
      title={claim.id}
      description={`${claim.vehicleNo} ·${claim.ownerName}`}
      actions={
        <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-xs">
          <Link to={backTo}>
            <ArrowLeft className="size-3.5" />
            Back
          </Link>
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Hero Summary Card */}
        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between">
            {/* Left: Identity & Meta */}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                  {claim.id}
                </span>
                <StatusBadge status={claim.status} />
                <span className="text-xs text-muted-foreground">
                  Submitted {formatDate(claim.submittedAt)}
                </span>
              </div>

              <div>
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  {claim.ownerName}
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-mono font-medium text-foreground/80">
                    {claim.vehicleNo}
                  </span>
                  <span>·</span>
                  <span>{claim.incidentLocation}</span>
                  <span>·</span>
                  <span>Incident on {formatDate(claim.incidentDate)}</span>
                </p>
              </div>
            </div>

            {/* Right: Claim Amount + Primary Decision Buttons */}
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <div className="sm:text-right">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Estimated claim
                </p>
                <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                  {formatINR(claim.claimAmount)}
                </p>
              </div>

              {canDecide && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openRejectForm}
                    disabled={deciding}
                    className={cn(
                      "h-8 gap-1.5 rounded-lg border-destructive/30 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive",
                      rejectMode && "bg-destructive/10 ring-1 ring-destructive/40",
                    )}
                  >
                    <XCircle className="size-3.5" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleApprove}
                    disabled={deciding}
                    className="h-8 gap-1.5 rounded-lg bg-emerald-800 text-xs text-white hover:bg-emerald-900"
                  >
                    <Check className="size-3.5" />
                    Approve Level {currentLevel}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Inline Rejection Reason Drawer (opens when Reject is clicked) */}
          {canDecide && rejectMode && (
            <div className="border-t border-destructive/20 bg-destructive/[0.03] px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <XCircle className="size-4 text-destructive" />
                  <h3 className="text-xs font-semibold text-foreground">
                    Reason for rejecting {claim.id}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRejectMode(false);
                    setRemarksError("");
                  }}
                  aria-label="Close rejection form"
                  className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>

              {/* Quick Preset Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {REJECT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRemarks(preset);
                      setRemarksError("");
                    }}
                    className={cn(
                      "rounded-md border px-2 py-1 text-[11px] transition-colors",
                      remarks === preset
                        ? "border-destructive/50 bg-destructive/10 text-destructive"
                        : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <Textarea
                  ref={textareaRef}
                  rows={3}
                  maxLength={300}
                  value={remarks}
                  onChange={(e) => {
                    setRemarks(e.target.value);
                    if (remarksError) setRemarksError("");
                  }}
                  placeholder="Explain why this claim is being rejected (min 10 characters)..."
                  className="resize-none bg-background text-[13px]"
                  aria-label="Reason for rejection"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px]">
                    {remarksError ? (
                      <span role="alert" className="flex items-center gap-1 text-destructive">
                        <AlertCircle className="size-3 shrink-0" />
                        {remarksError}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {remarks.length}/300 characters · required to reject
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => {
                        setRejectMode(false);
                        setRemarksError("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={handleConfirmReject}
                    >
                      Confirm rejection
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Approval Progress Stepper Strip */}
          <div className="border-t border-border/70 bg-muted/25 px-5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <ShieldCheck className="size-3.5 text-primary" />
                <span>{requiredApprovalLabel(totalLevels)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalLevels }, (_, idx) => {
                  const lvl = idx + 1;
                  const record = claim.approvals.find((a) => a.level === lvl);
                  const isApproved = record?.action === "approved";
                  const isRejected = record?.action === "rejected";
                  const isCurrent = claim.status === "Pending" && currentLevel === lvl;

                  return (
                    <div
                      key={lvl}
                      className={cn(
                        "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                        isApproved
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : isRejected
                            ? "border-destructive/30 bg-destructive/10 text-destructive"
                            : isCurrent
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                              : "border-border bg-background text-muted-foreground",
                      )}
                    >
                      {isApproved ? (
                        <CheckCircle2 className="size-3" />
                      ) : isRejected ? (
                        <XCircle className="size-3" />
                      ) : (
                        <Clock3 className="size-3" />
                      )}
                      <span>L{lvl}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Main Content Bento Grid */}
        <div className="grid items-start gap-5 xl:grid-cols-12">
          {/* Left 8 Columns: Details & Documents */}
          <div className="space-y-5 xl:col-span-8">
            {/* Vehicle & Policyholder */}
            <section className="divide-y divide-border/70 rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Car className="size-4 text-muted-foreground" />
                  <span>Vehicle & policy</span>
                </div>
                <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                  <CopyableValue label="Vehicle number" value={claim.vehicleNo} mono />
                  <CopyableValue label="RC number" value={claim.rcNo} mono />
                  <CopyableValue label="Policy number" value={claim.policyNo} mono />
                </dl>
              </div>

              <div className="p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <UserRound className="size-4 text-muted-foreground" />
                  <span>Policyholder</span>
                </div>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <CopyableValue label="Owner name" value={claim.ownerName} />
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <Phone className="size-3" />
                      Contact
                    </dt>
                    <dd className="mt-1 font-mono text-xs font-medium text-foreground">
                      {claim.contact}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <Mail className="size-3" />
                      Email
                    </dt>
                    <dd className="mt-1 truncate text-[13px] font-medium text-foreground">
                      {claim.email}
                    </dd>
                  </div>
                  <CopyableValue label="Driving licence" value={claim.dlNo} mono />
                </dl>
              </div>

              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <MapPin className="size-4 text-muted-foreground" />
                    <span>Incident report</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Calendar className="size-3" />
                    {formatDate(claim.incidentDate)}
                  </span>
                </div>

                <p className="mt-3 text-xs font-medium text-foreground">{claim.incidentLocation}</p>
                <div className="mt-2.5 rounded-xl border border-border/70 bg-muted/30 p-3.5 text-[13px] leading-relaxed text-foreground/90">
                  {claim.incidentDetails}
                </div>
              </div>
            </section>

            {/* Documents */}
            <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <h2 className="text-xs font-semibold text-foreground">Attached documents</h2>
                <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {claim.documents.length} {claim.documents.length === 1 ? "file" : "files"}
                </span>
              </div>

              {claim.documents.length > 0 ? (
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {claim.documents.map((doc) => {
                    const isImage = doc.type.startsWith("image/");
                    return (
                      <li
                        key={`${doc.category}-${doc.name}`}
                        className="flex items-center gap-3 rounded-xl border border-border/80 bg-background/60 p-3 transition-all hover:border-border hover:bg-muted/30"
                      >
                        {isImage && doc.filePath ? (
                          <AuthenticatedImage
                            filePath={doc.filePath}
                            alt={doc.name}
                            className="size-14 shrink-0 overflow-hidden rounded-lg border border-border/70"
                          />
                        ) : (
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                            {isImage ? (
                              <ImageIcon className="size-4" />
                            ) : (
                              <FileText className="size-4" />
                            )}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-foreground">
                            {doc.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="truncate">{doc.category}</span>
                            <span>·</span>
                            <span className="shrink-0 tabular-nums">{formatSize(doc.size)}</span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-muted-foreground">No documents attached.</p>
              )}
            </section>
          </div>

          {/* Right 4 Columns: Sticky Timeline */}
          <aside className="xl:sticky xl:top-16 xl:col-span-4">
            <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <h2 className="text-xs font-semibold text-foreground">Approval timeline</h2>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {claim.approvals.length}/{totalLevels} completed
                </span>
              </div>

              <ol className="relative ml-2.5 mt-4 space-y-5 border-l border-border pl-5">
                {claim.approvals.map((a) => {
                  const approved = a.action === "approved";
                  return (
                    <li key={`${a.level}-${a.at}`} className="relative">
                      <span
                        className={cn(
                          "absolute -left-[29px] top-0.5 grid size-5 place-items-center rounded-full ring-4 ring-card",
                          approved
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {approved ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : (
                          <XCircle className="size-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">
                          Level {a.level} {a.action}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          <span className="capitalize">{a.actor}</span> · {formatDate(a.at)}
                        </p>
                        {a.remarks && (
                          <p className="mt-2 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-2 text-xs text-muted-foreground">
                            {a.remarks}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}

                {claim.status === "Pending" && (
                  <li className="relative">
                    <span className="absolute -left-[29px] top-0.5 grid size-5 place-items-center rounded-full bg-amber-500/15 text-amber-600 ring-4 ring-card dark:text-amber-400">
                      <Clock3 className="size-3.5" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Awaiting Level {currentLevel} review
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Step {currentLevel} of {totalLevels} required
                      </p>
                    </div>
                  </li>
                )}

                {!claim.approvals.length && claim.status !== "Pending" && (
                  <li className="text-xs text-muted-foreground">No decisions recorded.</li>
                )}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
