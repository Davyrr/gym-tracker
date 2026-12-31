import type { FieldErrors } from "./types";

/** An API call that came back with a non-2xx status. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(ApiError.messageFrom(body) ?? `Request failed (${status})`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  /** Per-field validation errors, if the response had any. */
  get fieldErrors(): FieldErrors {
    if (!isRecord(this.body)) return {};
    const errors: FieldErrors = {};
    for (const [field, value] of Object.entries(this.body)) {
      if (Array.isArray(value)) errors[field] = value.map(String);
    }
    return errors;
  }

  private static messageFrom(body: unknown): string | undefined {
    if (isRecord(body) && typeof body.detail === "string") return body.detail;
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads Django's CSRF cookie, which must be echoed back on writes. */
export function getCsrfToken(): string | undefined {
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith("csrftoken="))
    ?.split("=")[1];
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = getCsrfToken();
    if (token) headers["X-CSRFToken"] = token;
  }

  const init: RequestInit = { method, headers, credentials: "same-origin" };
  if (body !== undefined) init.body = JSON.stringify(body);

  const response = await fetch(`/api${path}`, init);
  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<undefined>("DELETE", path),
};

/**
 * The message to show above a form when a submit fails, or null when there is
 * nothing to add because the errors are already shown next to their fields.
 */
export function formErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (Object.keys(error.fieldErrors).length > 0) return null;
    if (error.status < 500) return error.message;
  }
  return "Couldn't reach the server. Check your connection and try again.";
}
