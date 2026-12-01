import { sessionCookieHeader } from "@/lib/auth/session";

export async function POST() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookieHeader("", 0) },
  });
}
