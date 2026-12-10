const TOKEN_KEY = "mcs-token-v1";

export const API_BASE_URL: string = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:8080"
).replace(/\/+$/, "");

/** JWT storage (localStorage). Wrapped in try/catch so private-mode browsers do not crash. */
export const tokenStorage = {
  get(): string | null {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

/** Error thrown for every non-2xx response (and for network failures, status 0). */
export class ApiError extends Error {
  status: number;
  /** Field -> message map from the backend `errors` object (validation failures). */
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

let unauthorizedHandler: (() => void) | null = null;

/** Called when an authenticated request comes back 401 (expired / revoked token). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Plain objects are sent as JSON, FormData as multipart (do not set Content-Type manually). */
  body?: unknown;
  /** Override the stored token (used by logout, which runs after local state is cleared). */
  token?: string | null;
  /** Set false for public endpoints (signup / signin). */
  auth?: boolean;
};

export async function apiFetch<T>(
  path: string,
  { method = "GET", body, token, auth = true }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const authToken = auth ? (token ?? tokenStorage.get()) : null;
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check that the backend is running.");
  }

  if (!response.ok) throw await responseError(response, authToken);

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  return data as T;
}

/** Fetch binary content from an authenticated backend route, such as /uploads/{filePath}. */
export async function apiFetchBlob(path: string): Promise<Blob> {
  const authToken = tokenStorage.get();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        Accept: "*/*",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check that the backend is running.");
  }

  if (!response.ok) throw await responseError(response, authToken);
  return response.blob();
}

async function responseError(response: Response, authToken: string | null): Promise<ApiError> {
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  const err = (data ?? {}) as { message?: string; errors?: Record<string, string> };
  if (response.status === 401 && authToken) unauthorizedHandler?.();
  return new ApiError(
    response.status,
    err.message ?? `Request failed (${response.status})`,
    err.errors ?? {},
  );
}
