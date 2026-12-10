import { useMutation } from "@tanstack/react-query";

import { apiFetch, tokenStorage } from "@/lib/api/client";
import type {
  AuthResponse,
  MessageResponse,
  SigninPayload,
  SignupPayload,
  SignupResponse,
} from "@/lib/api/types";

/** POST /api/auth/signup — registers a USER account. */
export function useSignupMutation() {
  return useMutation({
    mutationFn: (payload: SignupPayload) =>
      apiFetch<SignupResponse>("/api/auth/signup", { method: "POST", body: payload, auth: false }),
  });
}

/** POST /api/auth/signin — stores the JWT on success. */
export function useSigninMutation() {
  return useMutation({
    mutationFn: (payload: SigninPayload) =>
      apiFetch<AuthResponse>("/api/auth/signin", { method: "POST", body: payload, auth: false }),
    onSuccess: (response) => tokenStorage.set(response.token),
  });
}

/** POST /api/auth/logout — revokes the token server-side. The token is passed explicitly. */
export function useLogoutMutation() {
  return useMutation({
    mutationFn: (token: string) => apiFetch<MessageResponse>("/api/auth/logout", { method: "POST", token }),
  });
}
