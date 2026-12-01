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

/** Resets failed files (attempts 0) and resumes a failed meeting at the step that failed. */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/retry">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref, meeting } = await ownMeeting(user.uid, id);
    if (meeting.status !== "failed") throw new HttpError(409, "not_failed");

    const step = meeting.error?.split(":")[0];
    const resumeAt = step === "summarizing" ? "summarizing" : "transcribing";
    const files = await ref.collection(COLLECTIONS.audioFiles).where("status", "==", "failed").get();
    const batch = adminDb().batch();
    files.docs.forEach((d) => batch.update(d.ref, { status: "uploaded", attempts: 0, nextAttemptAt: null, error: null }));
    const now = new Date();
    batch.update(ref, { status: resumeAt, error: null, summaryBusyRuns: 0, lastProgressAt: now, updatedAt: now });
    await batch.commit();

    after(() => runAdvance(id).then(() => undefined));
    return withCors(req, Response.json({ status: resumeAt }, { status: 202 }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
