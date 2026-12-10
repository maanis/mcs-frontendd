import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import { toClaim } from "@/lib/api/mappers";
import type { ApiClaim, DecisionPayload } from "@/lib/api/types";
import type { ClaimFormValues } from "@/lib/mcs-model";

/** Query keys. Invalidate a key to refetch that list. */
export const claimKeys = {
  all: ["claims"] as const, //                     prefix of every claim list below
  mine: ["claims", "mine"] as const, //            USER
  approver: (view: "pending" | "history") => ["claims", "approver", view] as const, // APPROVER
  admin: ["claims", "admin"] as const, //          ADMIN
};

export type ClaimFiles = {
  dl: File;
  rc: File;
  vehicleImages: File[];
};

/** Form values -> multipart body expected by POST /api/claims. */
export function buildClaimFormData(values: ClaimFormValues, files: ClaimFiles): FormData {
  const form = new FormData();
  form.append("vehicleNumber", values.vehicleNo);
  form.append("rcNumber", values.rcNo);
  form.append("personName", values.ownerName);
  form.append("contactNumber", values.contact);
  form.append("email", values.email);
  form.append("dlNumber", values.dlNo);
  form.append("policyNumber", values.policyNo);
  form.append("incidentDate", values.incidentDate); // yyyy-MM-dd
  form.append("incidentDetails", values.incidentDetails);
  form.append("incidentLocation", values.incidentLocation);
  form.append("claimAmount", String(values.claimAmount));
  form.append("dl", files.dl);
  form.append("rc", files.rc);
  files.vehicleImages.forEach((file) => form.append("vehicleImages", file));
  return form;
}

// ---------------- USER ----------------

/** POST /api/claims — raise a claim. */
export function useRaiseClaimMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { values: ClaimFormValues; files: ClaimFiles }) => {
      const created = await apiFetch<ApiClaim>("/api/claims", {
        method: "POST",
        body: buildClaimFormData(input.values, input.files),
      });
      return toClaim(created);
    },
    onSuccess: (claim) => {
      // show the new claim immediately, then refresh from the server
      queryClient.setQueryData(claimKeys.mine, (old: ReturnType<typeof toClaim>[] | undefined) => [
        claim,
        ...(old ?? []).filter((item) => item.id !== claim.id),
      ]);
      void queryClient.invalidateQueries({ queryKey: claimKeys.all }); // admin / approver lists refetch too
    },
  });
}

/** GET /api/claims/my — claims raised by the logged-in user. */
export function useMyClaimsQuery(enabled: boolean) {
  return useQuery({
    queryKey: claimKeys.mine,
    queryFn: async () => (await apiFetch<ApiClaim[]>("/api/claims/my")).map(toClaim),
    enabled,
  });
}

// ---------------- APPROVER ----------------

/** GET /api/approver/claims?view=pending|history — only claims for the approver's own level. */
export function useApproverClaimsQuery(view: "pending" | "history", enabled: boolean) {
  return useQuery({
    queryKey: claimKeys.approver(view),
    queryFn: async () => (await apiFetch<ApiClaim[]>(`/api/approver/claims?view=${view}`)).map(toClaim),
    enabled,
  });
}

/** POST /api/approver/claims/{claimNumber}/decision — approve (moves to next level) or reject (instant). */
export function useDecisionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { claimNumber: string } & DecisionPayload) =>
      toClaim(
        await apiFetch<ApiClaim>(`/api/approver/claims/${encodeURIComponent(input.claimNumber)}/decision`, {
          method: "POST",
          body: { action: input.action, remarks: input.remarks },
        }),
      ),
    // the claim moved (next level / finished): refetch every claim list so each dashboard shows the new state
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claimKeys.all }),
  });
}

// ---------------- ADMIN ----------------

/** GET /api/admin/claims — every claim. */
export function useAdminClaimsQuery(enabled: boolean) {
  return useQuery({
    queryKey: claimKeys.admin,
    queryFn: async () => (await apiFetch<ApiClaim[]>("/api/admin/claims")).map(toClaim),
    enabled,
  });
}
