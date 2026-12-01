import { COLLECTIONS, MinutesOutputSchema } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb, withUpdatedAt } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";

export const OPTIONS = preflight;

const Body = z.union([
  z.object({ editedOutput: MinutesOutputSchema }).strict(),
  z.object({ reset: z.literal(true) }).strict(),
]);

/** Saves the user's edits to the minutes, or resets to the AI version (P4.9). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/meetings/[id]/output">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    await ownMeeting(user.uid, id);
    const body = await parseBody(req, Body);
    const ref = adminDb().collection(COLLECTIONS.meetingOutputs).doc(id);
    if (!(await ref.get()).exists) throw new HttpError(409, "not_ready");
    await ref.update(withUpdatedAt({ editedOutput: "reset" in body ? null : body.editedOutput }));
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
