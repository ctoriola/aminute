import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { defaultMode, proAvailable } from "@/lib/config/pipeline";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";

export const OPTIONS = preflight;

export async function GET(req: Request) {
  try {
    await getUserFromRequest(req);
    return withCors(req, Response.json({ proAvailable: proAvailable(), defaultMode: defaultMode() }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
