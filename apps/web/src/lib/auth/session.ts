import "server-only";

import { adminAuth } from "@/lib/firebase/admin";

export const SESSION_COOKIE = "__session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 days

/** Exchanges a fresh Firebase ID token for a session cookie value. */
export async function createSessionCookie(idToken: string): Promise<string> {
  const decoded = await adminAuth().verifyIdToken(idToken);
  // Only accept a recent sign-in, as Firebase recommends.
  if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
    throw new Error("stale_sign_in");
  }
  return adminAuth().createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
}

export function sessionCookieHeader(value: string, maxAge = SESSION_MAX_AGE_SECONDS): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
