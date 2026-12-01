import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";

export const OPTIONS = preflight;

/** Returns the signed-in user (cookie session or Bearer ID token). */
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    return withCors(req, Response.json({ uid: user.uid, email: user.email }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
