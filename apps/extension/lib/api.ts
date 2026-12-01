import type { ApiCall } from "@aminute/shared/browser";
import { APP_URL } from "./config";
import { currentUser } from "./firebase";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** Calls the A Minute API with a fresh Firebase ID token (refreshed before each call, P7.7). */
export const api: ApiCall = async <T,>(path: string, init: { method?: string; body?: unknown } = {}) => {
  const user = await currentUser();
  const headers: Record<string, string> = {};
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${APP_URL}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "network_error");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "request_failed");
  return data as T;
};

export function friendlyError(err: unknown): string {
  const code = (err as { code?: string }).code ?? "network_error";
  const messages: Record<string, string> = {
    invalid_code: "That code is not right. Check the email and try again.",
    code_expired: "That code has expired. Ask for a new one.",
    too_many_attempts: "Too many wrong codes. Ask for a new code.",
    code_sent_recently: "A code was sent a moment ago. Wait 30 seconds.",
    too_many_codes: "Too many codes requested. Try again in an hour.",
    unauthorized: "Please sign in again.",
    network_error: "Could not reach A Minute. Check your connection.",
    storage_not_configured: "Recording storage is not set up on the server yet.",
    pro_unavailable: "Pro mode is not set up on the server.",
  };
  return messages[code] ?? "Something went wrong. Please try again.";
}
