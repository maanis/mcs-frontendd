import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { ApiUser, RegisterApproverPayload, SignupPayload, SignupResponse } from "@/lib/api/types";

export const adminKeys = {
  users: ["admin", "users"] as const,
  approvers: ["admin", "approvers"] as const,
};

/** GET /api/admin/users?role=USER — all user accounts. */
export function useUsersQuery() {
  return useQuery({
    queryKey: adminKeys.users,
    queryFn: () => apiFetch<ApiUser[]>("/api/admin/users?role=USER"),
  });
}

/** GET /api/admin/approvers — approvers ordered by level. */
export function useApproversQuery() {
  return useQuery({
    queryKey: adminKeys.approvers,
    queryFn: () => apiFetch<ApiUser[]>("/api/admin/approvers"),
  });
}

/** POST /api/admin/users — register a USER. */
export function useRegisterUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SignupPayload) =>
      apiFetch<SignupResponse>("/api/admin/users", { method: "POST", body: payload }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.users }),
  });
}

/** POST /api/admin/approvers — register an APPROVER with level 1, 2 or 3. */
export function useRegisterApproverMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterApproverPayload) =>
      apiFetch<SignupResponse>("/api/admin/approvers", { method: "POST", body: payload }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.approvers }),
  });
}
