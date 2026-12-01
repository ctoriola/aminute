import { z } from "zod";
import { createSessionCookie, sessionCookieHeader } from "@/lib/auth/session";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";

const Body = z.object({ idToken: z.string().min(20) });

/** Dashboard only (same origin): exchanges a fresh ID token for an httpOnly session cookie. */
export async function POST(req: Request) {
  try {
    const { idToken } = await parseBody(req, Body);
    let cookie: string;
    try {
      cookie = await createSessionCookie(idToken);
    } catch {
      throw new HttpError(401, "unauthorized");
    }
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookieHeader(cookie) },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
