import { after } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";
import { IN_PROGRESS, STALE_AFTER_MS, ownMeeting } from "@/lib/meetings/own";
import { runAdvance } from "@/lib/pipeline/deps";

export const maxDuration = 300;
export const OPTIONS = preflight;

/** Fallback that keeps a meeting moving: runs advance() if nothing has moved for 2 minutes. Idempotent. */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/sync">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { meeting } = await ownMeeting(user.uid, id);
    const last = meeting.lastProgressAt as unknown as Timestamp | null;
    const inProgress = (IN_PROGRESS as readonly string[]).includes(meeting.status);
    const stale = !last || Date.now() - last.toMillis() > STALE_AFTER_MS;
    const started = inProgress && stale;
    if (started) after(() => runAdvance(id).then(() => undefined));
    return withCors(req, Response.json({ status: meeting.status, advanced: started }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
