import { COLLECTIONS } from "@aminute/shared";
import { after } from "next/server";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";
import { runAdvance } from "@/lib/pipeline/deps";

export const maxDuration = 300;
export const OPTIONS = preflight;

/** Re-runs only the summary with the current speaker names (spec 8). Replaces edits and action points. */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/regenerate">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref, meeting } = await ownMeeting(user.uid, id);
    const canRegenerate = meeting.status === "ready" || (meeting.status === "failed" && meeting.error?.startsWith("summarizing"));
    if (!canRegenerate) throw new HttpError(409, "not_ready");
    const transcript = await adminDb().collection(COLLECTIONS.transcripts).doc(id).get();
    if (!transcript.exists) throw new HttpError(409, "no_transcript");
    const now = new Date();
    await ref.update({ status: "summarizing", error: null, summaryBusyRuns: 0, lastProgressAt: now, updatedAt: now });
    after(() => runAdvance(id).then(() => undefined));
    return withCors(req, Response.json({ status: "summarizing" }, { status: 202 }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
