import { useState } from "react";
import { ArrowRight, Lock, ShieldCheck } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/mcs-model";

const LEVEL_1_LIMIT = 25_000;
const LEVEL_2_LIMIT = 50_000;

const TIERS = [
  {
    level: 1,
    label: "Level 1",
    rule: "Claim amount up to ₹25,000",
    range: "Up to ₹25,000",
    steps: ["L1"],
    accent: "bg-primary",
    note: "Requires Level 1 approval only.",
  },
  {
    level: 2,
    label: "Level 2",
    rule: "Claim amount up to ₹50,000",
    range: "₹25,001 – ₹50,000",
    steps: ["L1", "L2"],
    accent: "bg-amber-500",
    note: "Requires sequential Level 1 and Level 2 approval.",
  },
  {
    level: 3,
    label: "Level 3",
    rule: "Claim amount greater than ₹50,000",
    range: "Above ₹50,000",
    steps: ["L1", "L2", "L3"],
    accent: "bg-destructive",
    note: "Escalates through Levels 1, 2, and 3.",
  },
] as const;

export default function LimitsPage() {
  const [testAmount, setTestAmount] = useState("35000");
  const parsed = Number(testAmount) || 0;

  const matchedLevel =
    parsed <= 0
      ? null
      : parsed <= LEVEL_1_LIMIT
        ? 1
        : parsed <= LEVEL_2_LIMIT
          ? 2
          : 3;

  return (
    <AppShell
      title="Approval limits"
      description="Fixed claim amount thresholds that determine the required approval levels."
      actions={
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
          <Lock className="size-3.5" />
          Fixed policy
        </span>
      }
    >
      <div className="space-y-5">
        {/* 3-Tier Summary Strip */}
        <section className="grid divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {TIERS.map((tier) => (
            <div key={tier.level} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <span className={cn("size-1.5 rounded-full", tier.accent)} />
                  {tier.label}
                </span>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                  {tier.steps.join(" → ")}
                </span>
              </div>
              <p className="mt-2 text-base font-semibold tracking-tight tabular-nums text-foreground">
                {tier.range}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {tier.rule}
              </p>
            </div>
          ))}
        </section>

        {/* Policy Rules + Quick Route Check */}
        <div className="grid items-start gap-5 xl:grid-cols-12">
          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-7">
            <div className="flex items-center gap-2 border-b border-border/70 pb-3">
              <ShieldCheck className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Approval routing rules
              </h2>
            </div>

            <ul className="mt-4 space-y-2.5">
              {TIERS.map((tier) => {
                const highlighted = matchedLevel === tier.level;
                return (
                  <li
                    key={tier.level}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-all",
                      highlighted
                        ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                        : "border-border/70 bg-muted/20",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-foreground">
                        {tier.label} — {tier.rule}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {tier.note}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {tier.steps.map((step, idx) => (
                        <span
                          key={step}
                          className="inline-flex items-center gap-1"
                        >
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-medium",
                              highlighted
                                ? "bg-primary text-primary-foreground"
                                : "bg-background text-foreground ring-1 ring-border/70",
                            )}
                          >
                            {step}
                          </span>
                          {idx < tier.steps.length - 1 && (
                            <ArrowRight className="size-3 text-muted-foreground" />
                          )}
                        </span>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Route Simulator */}
          <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="route-simulator"
                className="text-xs font-semibold text-foreground"
              >
                Check approval level
              </label>
              {matchedLevel && (
                <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  Level {matchedLevel}
                </span>
              )}
            </div>

            <div className="relative mt-3">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                ₹
              </span>
              <Input
                id="route-simulator"
                type="number"
                min={1}
                value={testAmount}
                onChange={(e) => setTestAmount(e.target.value)}
                placeholder="Enter claim amount"
                className="h-9 pl-7 text-[13px] tabular-nums"
              />
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
              {matchedLevel
                ? `A ${formatINR(parsed)} claim routes to ${matchedLevel === 1
                  ? "Level 1 only."
                  : matchedLevel === 2
                    ? "Level 1 → Level 2."
                    : "Level 1 → Level 2 → Level 3."
                }`
                : "Enter a claim amount above to see which approval level applies."}
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}