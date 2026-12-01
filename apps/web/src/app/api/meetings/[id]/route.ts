import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { withUpdatedAt } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { deleteMeeting } from "@/lib/meetings/deleteMeeting";
import { IN_PROGRESS, ownMeeting } from "@/lib/meetings/own";

export const OPTIONS = preflight;

const Patch = z.object({ title: z.string().trim().min(1).max(200) }).strict();

/** Rename a meeting. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/meetings/[id]">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref } = await ownMeeting(user.uid, id);
    const { title } = await parseBody(req, Patch);
    await ref.update(withUpdatedAt({ title }));
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}

/** Delete the meeting: audio in storage, then all its records (P4.13). */
export async function DELETE(req: Request, ctx: RouteContext<"/api/meetings/[id]">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { meeting } = await ownMeeting(user.uid, id);
    const lock = meeting.advancingUntil as unknown as { toMillis?: () => number } | null;
    if ((IN_PROGRESS as readonly string[]).includes(meeting.status) && lock?.toMillis && lock.toMillis() > Date.now()) {
      throw new HttpError(409, "busy_processing");
    }
    await deleteMeeting(user.uid, id);
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
