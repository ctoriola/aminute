"use client";

import { firebaseClient } from "@/lib/firebase/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** fetch for our API: JSON in and out, Bearer ID token when signed in. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const user = firebaseClient().auth.currentUser;
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "request_failed");
  return data as T;
}

/** Plain-English messages for API error codes (P8.4 extends this list). */
export function friendlyError(err: unknown): string {
  const code = err instanceof ApiError ? err.code : "network_error";
  const messages: Record<string, string> = {
    invalid_body: "Please check what you entered and try again.",
    invalid_code: "That code is not right. Check the email and try again.",
    code_expired: "That code has expired. Ask for a new one.",
    too_many_attempts: "Too many wrong codes. Ask for a new code.",
    code_sent_recently: "A code was sent a moment ago. Wait 30 seconds before asking again.",
    too_many_codes: "Too many codes requested. Try again in an hour.",
    email_not_configured: "Sign-in email is not set up on the server yet (RESEND_API_KEY).",
    auth_not_configured: "Sign-in is not set up on the server yet (AUTH_CODE_SECRET).",
    email_send_failed: "We could not send the email. Try again shortly.",
    unauthorized: "Please sign in again.",
    storage_not_configured: "Recording storage is not set up on the server yet (B2 settings in Vercel).",
    unsupported_audio_type: "That audio type is not supported. Use MP3, M4A, WAV, WebM or OGG.",
    file_too_large: "That file is over 50 MB.",
    object_missing: "The upload did not finish. Please try again.",
    pro_unavailable: "Pro mode is not set up on the server.",
    not_found: "That meeting was not found.",
    network_error: "Could not reach the server. Check your connection.",
  };
  return messages[code] ?? "Something went wrong. Please try again.";
}
