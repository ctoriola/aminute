import { COLLECTIONS } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";

const Body = z.object({
  endedAt: z.coerce.date().nullable().optional(),
  durationSeconds: z.number().int().nonnegative().max(6 * 3600).nullable().optional(),
});

export const OPTIONS = preflight;

/** All files are uploaded: status uploaded (P7.4). The client then calls process. */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/uploaded">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref, meeting } = await ownMeeting(user.uid, id);
    const body = await parseBody(req, Body);
    if (meeting.status === "uploaded") return withCors(req, Response.json({ status: "uploaded" }));
    if (meeting.status !== "uploading") throw new HttpError(409, "not_uploading");
    const files = await ref.collection(COLLECTIONS.audioFiles).limit(1).get();
    if (files.empty) throw new HttpError(409, "no_audio");
    const now = new Date();
    await ref.update({
      status: "uploaded",
      ...(body.endedAt !== undefined ? { endedAt: body.endedAt } : {}),
      ...(body.durationSeconds !== undefined ? { durationSeconds: body.durationSeconds } : {}),
      lastProgressAt: now,
      updatedAt: now,
    });
    return withCors(req, Response.json({ status: "uploaded" }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
