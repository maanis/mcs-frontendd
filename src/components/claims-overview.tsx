import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { ArrowUpRight } from "lucide-react";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ClaimsTable } from "@/components/mcs-ui";
import { cn } from "@/lib/utils";
import { formatINR, type Claim } from "@/lib/mcs-model";

type ChartMetric = "count" | "amount";

const chartConfig = {
  count: { label: "Claims", color: "var(--chart-2)" },
  amount: { label: "Value", color: "var(--primary)" },
} satisfies ChartConfig;

export function ClaimsOverview({
  claims,
  recentTitle,
  recentLink,
  recentLimit = 4,
}: {
  claims: Claim[];
  recentTitle: string;
  recentLink: { to: string; label: string };
  recentLimit?: number;
}) {
  const [metric, setMetric] = useState<ChartMetric>("count");

  const stats = useMemo(() => {
    const pending = claims.filter((c) => c.status === "Pending");
    const approved = claims.filter((c) => c.status === "Approved");
    const rejected = claims.filter((c) => c.status === "Rejected");

    const sum = (list: Claim[]) =>
      list.reduce((acc, item) => acc + item.claimAmount, 0);

    const total = claims.length;
    const totalAmount = sum(claims);
    const pendingAmount = sum(pending);
    const approvedAmount = sum(approved);
    const rejectedAmount = sum(rejected);

    const pct = (count: number) =>
      total > 0 ? Math.round((count / total) * 100) : 0;

    return {
      total,
      totalAmount,
      approvedAmount,
      approvalRate: pct(approved.length),
      rows: [
        {
          status: "Pending",
          count: pending.length,
          amount: pendingAmount,
          pct: pct(pending.length),
          fill: "var(--chart-4)",
          dot: "bg-amber-500",
        },
        {
          status: "Approved",
          count: approved.length,
          amount: approvedAmount,
          pct: pct(approved.length),
          fill: "var(--primary)",
          dot: "bg-primary",
        },
        {
          status: "Rejected",
          count: rejected.length,
          amount: rejectedAmount,
          pct: pct(rejected.length),
          fill: "var(--destructive)",
          dot: "bg-destructive",
        },
      ],
    };
  }, [claims]);

  const recent = useMemo(
    () =>
      [...claims]
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
        .slice(0, recentLimit),
    [claims, recentLimit],
  );

  return (
    <div className="space-y-5">
      {/* Unified KPI Metric Bar */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="grid divide-y divide-border/70 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {/* Total */}
          <div className="p-4 sm:p-5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Total claims
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {stats.total}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              All-time submissions
            </p>
          </div>

          {/* Pending / Approved / Rejected */}
          {stats.rows.map((item) => (
            <div key={item.status} className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <span className={cn("size-1.5 rounded-full", item.dot)} />
                  {item.status}
                </span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                  {item.pct}%
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {item.count}
              </p>
              <p className="mt-1 truncate text-[11px] tabular-nums text-muted-foreground">
                {formatINR(item.amount)}
              </p>
            </div>
          ))}

          {/* Claimed Value */}
          <div className="bg-muted/25 p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              Claimed value
            </p>
            <p className="mt-2 truncate text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatINR(stats.totalAmount)}
            </p>
            <p className="mt-1 truncate text-[11px] tabular-nums text-primary">
              {formatINR(stats.approvedAmount)} approved
            </p>
          </div>
        </div>

        {/* Stacked Proportion Bar */}
        {stats.total > 0 && (
          <div className="flex h-1 w-full bg-muted">
            {stats.rows.map((item) =>
              item.pct > 0 ? (
                <div
                  key={item.status}
                  style={{
                    width: `${item.pct}%`,
                    backgroundColor: item.fill,
                  }}
                  className="h-full transition-all duration-300"
                  title={`${item.status}: ${item.pct}%`}
                />
              ) : null,
            )}
          </div>
        )}
      </section>

      {/* Main Content Grid: Analytics + Recent Claims */}
      <div className="grid items-start gap-5 xl:grid-cols-12">
        {/* Status Analytics */}
        <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Status breakdown
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stats.approvalRate}% overall approval rate
              </p>
            </div>

            {/* Count / Value Toggle */}
            <div className="grid grid-cols-2 rounded-lg bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setMetric("count")}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium transition-all",
                  metric === "count"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Count
              </button>
              <button
                type="button"
                onClick={() => setMetric("amount")}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium transition-all",
                  metric === "amount"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Value
              </button>
            </div>
          </div>

          <ChartContainer
            config={chartConfig}
            className="mt-5 aspect-auto h-[200px] w-full"
          >
            <BarChart
              data={stats.rows}
              margin={{ top: 8, left: metric === "amount" ? 4 : -24, right: 8 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="status"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                fontSize={11}
                tickFormatter={(v: number) =>
                  metric === "amount"
                    ? v >= 1000
                      ? `₹${Math.round(v / 1000)}k`
                      : `₹${v}`
                    : String(v)
                }
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                content={
                  <ChartTooltipContent
                    hideIndicator
                    formatter={(value) =>
                      metric === "amount"
                        ? formatINR(Number(value))
                        : `${value} claims`
                    }
                  />
                }
              />
              <Bar dataKey={metric} radius={[6, 6, 0, 0]} maxBarSize={42}>
                {stats.rows.map((entry) => (
                  <Cell key={entry.status} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>

          {/* Clean Row Breakdown */}
          <div className="mt-4 divide-y divide-border/70 border-t border-border/70 pt-2">
            {stats.rows.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between py-2 text-xs"
              >
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span className={cn("size-2 rounded-full", item.dot)} />
                  <span className="font-medium text-foreground">
                    {item.status}
                  </span>
                </span>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-muted-foreground">
                    {formatINR(item.amount)}
                  </span>
                  <span className="w-7 text-right font-semibold text-foreground">
                    {item.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Claims */}
        <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] xl:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-semibold text-foreground">
                {recentTitle}
              </h2>
              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                {recent.length}
              </span>
            </div>
            <Link
              to={recentLink.to}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent"
            >
              {recentLink.label}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          <ClaimsTable claims={recent} />
        </section>
      </div>
    </div>
  );
}