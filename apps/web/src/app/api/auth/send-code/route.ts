import { z } from "zod";
import { requestSignInCode } from "@/lib/auth/codes";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse, parseBody } from "@/lib/http/errors";

const Body = z.object({ email: z.string().trim().email().max(254) });

export const OPTIONS = preflight;

export async function POST(req: Request) {
  try {
    const { email } = await parseBody(req, Body);
    await requestSignInCode(email);
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
