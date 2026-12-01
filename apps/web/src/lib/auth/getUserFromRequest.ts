import "server-only";

import { adminAuth } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http/errors";
import { SESSION_COOKIE } from "./session";

export type RequestUser = { uid: string; email: string | null };

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=") || null;
  }
  return null;
}

/**
 * Accepts `Authorization: Bearer <Firebase ID token>` (extension, dashboard fetches)
 * or the dashboard session cookie. Throws HttpError 401 otherwise.
 */
export async function getUserFromRequest(req: Request): Promise<RequestUser> {
  const auth = req.headers.get("authorization");
  try {
    if (auth?.startsWith("Bearer ")) {
      const decoded = await adminAuth().verifyIdToken(auth.slice(7).trim());
      return { uid: decoded.uid, email: decoded.email ?? null };
    }
    const cookie = readCookie(req, SESSION_COOKIE);
    if (cookie) {
      const decoded = await adminAuth().verifySessionCookie(cookie, true);
      return { uid: decoded.uid, email: decoded.email ?? null };
    }
  } catch {
    throw new HttpError(401, "unauthorized");
  }
  throw new HttpError(401, "unauthorized");
}
