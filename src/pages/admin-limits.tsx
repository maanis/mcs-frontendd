import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApprovalLimitsQuery, useUpdateApprovalLimitsMutation } from "@/lib/api/limits";
import { ApiError } from "@/lib/api/client";
import { levelRangeLabel } from "@/lib/mcs-model";

/** ADMIN: change which claim amounts need Level 1, 2 or 3 approval. */
export default function AdminLimitsPage() {
  const { data, isLoading, error } = useApprovalLimitsQuery();
  const update = useUpdateApprovalLimitsMutation();
  const [level1, setLevel1] = useState("");
  const [level2, setLevel2] = useState("");
  const [fieldError, setFieldError] = useState<{ level1?: string; level2?: string }>({});

  // fill the inputs once the current limits arrive (and after a save)
  useEffect(() => {
    if (data) {
      setLevel1(String(data.level1));
      setLevel2(String(data.level2));
    }
  }, [data]);

  const n1 = Number(level1);
  const n2 = Number(level2);
  const valid = Number.isFinite(n1) && Number.isFinite(n2) && n1 >= 1 && n2 > n1;

  const save = async () => {
    const problems: { level1?: string; level2?: string } = {};
    if (!(n1 >= 1)) problems.level1 = "Enter an amount of at least 1";
    if (!(n2 > n1)) problems.level2 = "Level 2 limit must be greater than the Level 1 limit";
    setFieldError(problems);
    if (Object.keys(problems).length) return;

    try {
      await update.mutateAsync({ level1: n1, level2: n2 });
      toast.success("Approval limits updated", { description: "Applies to claims raised from now on." });
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.level2Limit) setFieldError({ level2: e.fieldErrors.level2Limit });
      else toast.error(e instanceof Error ? e.message : "Could not save the limits");
    }
  };

  const preview = valid ? { level1: n1, level2: n2 } : data;

  return (
    <AppShell
      title="Approval limits"
      description="Decide which claim amounts need Level 1, Level 2 or Level 3 approval."
    >
      <div className="max-w-xl space-y-5">
        {error && <p className="text-sm text-destructive">Could not load the limits: {error.message}</p>}
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

        <div className="space-y-4 rounded-xl border border-border/80 bg-card p-4">
          <Field label="Level 1 – up to (₹)" htmlFor="limit-1" error={fieldError.level1}>
            <Input id="limit-1" type="number" min={1} inputMode="decimal" value={level1} onChange={(e) => setLevel1(e.target.value)} />
          </Field>
          <Field label="Level 2 – up to (₹)" htmlFor="limit-2" error={fieldError.level2}>
            <Input id="limit-2" type="number" min={1} inputMode="decimal" value={level2} onChange={(e) => setLevel2(e.target.value)} />
          </Field>
          <Button onClick={() => void save()} disabled={update.isPending || isLoading}>
            {update.isPending ? "Saving..." : "Save limits"}
          </Button>
        </div>

        {preview && (
          <div className="space-y-2 rounded-xl border border-border/80 bg-muted/30 p-4 text-sm">
            <p className="font-medium">How claims are routed</p>
            <ul className="space-y-1.5 text-muted-foreground">
              <li><span className="font-medium text-foreground">Level 1 only:</span> {levelRangeLabel(1, preview)}</li>
              <li><span className="font-medium text-foreground">Level 1 → Level 2:</span> {levelRangeLabel(2, preview)}</li>
              <li><span className="font-medium text-foreground">Level 1 → 2 → 3:</span> {levelRangeLabel(3, preview)}</li>
            </ul>
            <p className="pt-1 text-xs text-muted-foreground">
              A change applies to claims raised after you save. Claims already raised keep their approval levels.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
