import { z } from "zod";
import { verifySignInCode } from "@/lib/auth/codes";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse, parseBody } from "@/lib/http/errors";

const Body = z.object({
  email: z.string().trim().email().max(254),
  code: z.string().regex(/^\d{6}$/),
});

export const OPTIONS = preflight;

/** Returns a Firebase custom token; the client calls signInWithCustomToken. */
export async function POST(req: Request) {
  try {
    const { email, code } = await parseBody(req, Body);
    const customToken = await verifySignInCode(email, code);
    return withCors(req, Response.json({ customToken }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
