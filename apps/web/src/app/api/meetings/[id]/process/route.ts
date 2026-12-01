import { COLLECTIONS } from "@aminute/shared";
import { after } from "next/server";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";
import { runAdvance } from "@/lib/pipeline/deps";

export const maxDuration = 300;
export const OPTIONS = preflight;

/** Starts processing an uploaded meeting (spec 8). */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/process">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref, meeting } = await ownMeeting(user.uid, id);
    if (meeting.status !== "uploaded") throw new HttpError(409, "not_uploaded");
    const files = await ref.collection(COLLECTIONS.audioFiles).limit(1).get();
    if (files.empty) throw new HttpError(409, "no_audio");
    const now = new Date();
    await ref.update({ status: "transcribing", error: null, lastProgressAt: now, updatedAt: now });
    after(() => runAdvance(id).then(() => undefined));
    return withCors(req, Response.json({ status: "transcribing" }, { status: 202 }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
