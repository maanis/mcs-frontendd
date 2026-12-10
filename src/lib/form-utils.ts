import type { FieldErrors, FieldValues, Path, Resolver, UseFormSetError } from "react-hook-form";
import type { z } from "zod";

import { ApiError } from "@/lib/api/client";

/**
 * Minimal zod -> react-hook-form resolver. Used instead of @hookform/resolvers so that
 * schemas with z.coerce (string input -> number output) type-check cleanly.
 */
export function zodResolver<T extends FieldValues>(schema: z.ZodType): Resolver<T> {
  return async (values) => {
    const result = schema.safeParse(values);
    if (result.success) return { values: result.data as T, errors: {} };
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !errors[key]) errors[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as unknown as FieldErrors<T> };
  };
}

/**
 * Copies backend validation errors (`errors` map) onto react-hook-form fields.
 * `fieldMap` translates backend field names to form field names. Returns true if any was applied.
 */
export function applyApiFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, Path<T>>,
): boolean {
  if (!(error instanceof ApiError)) return false;
  let applied = false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const target = fieldMap[field];
    if (target) {
      setError(target, { type: "server", message });
      applied = true;
    }
  }
  return applied;
}
