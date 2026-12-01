import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time comparison of two secrets (hashing first makes the lengths equal). */
export function safeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Base URL of this deployment, without a trailing slash. */
export function appUrl(): string {
  const url =
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
