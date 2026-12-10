import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { ApprovalLimits } from "@/lib/mcs-model";

/** Cache key for the approval limits (L1 / L2 amount limits). */
export const limitsKey = ["approval-limits"] as const;

type ApiLimits = { level1Limit: number; level2Limit: number; updatedAt: string | null };

export type LimitsData = ApprovalLimits & { updatedAt: string | null };

const toLimits = (api: ApiLimits): LimitsData => ({
  level1: Number(api.level1Limit),
  level2: Number(api.level2Limit),
  updatedAt: api.updatedAt,
});

/** GET /api/approval-limits (any logged-in user). L1 = up to level1, L2 = up to level2, L3 = above level2. */
export function useApprovalLimitsQuery() {
  return useQuery({
    queryKey: limitsKey,
    queryFn: async () => toLimits(await apiFetch<ApiLimits>("/api/approval-limits")),
    staleTime: 5 * 60_000,
  });
}

/** PUT /api/admin/approval-limits (ADMIN). Applies to claims raised after the change. */
export function useUpdateApprovalLimitsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ApprovalLimits) =>
      toLimits(
        await apiFetch<ApiLimits>("/api/admin/approval-limits", {
          method: "PUT",
          body: { level1Limit: input.level1, level2Limit: input.level2 },
        }),
      ),
    onSuccess: (limits) => {
      queryClient.setQueryData(limitsKey, limits); // update the cache right away
      void queryClient.invalidateQueries({ queryKey: limitsKey });
    },
  });
}
