import { COLLECTIONS, type MergedUtterance } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb, withUpdatedAt } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";
import { formatTranscript } from "@/lib/pipeline/formatTranscript";

export const OPTIONS = preflight;

const Body = z.object({ speakerMap: z.record(z.string().max(40), z.string().trim().max(60)) }).strict();

/** Saves confirmed speaker names (P4.8). Empty names are removed. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/meetings/[id]/speakers">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    await ownMeeting(user.uid, id);
    const { speakerMap } = await parseBody(req, Body);
    const ref = adminDb().collection(COLLECTIONS.transcripts).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(409, "no_transcript");
    const utterances = (snap.get("utterances") as MergedUtterance[] | undefined) ?? [];
    const labels = new Set(utterances.map((u) => u.speaker));
    const clean = Object.fromEntries(Object.entries(speakerMap).filter(([label, name]) => labels.has(label) && name.length > 0));
    await ref.update(withUpdatedAt({ speakerMap: clean, text: formatTranscript(utterances, clean) }));
    return withCors(req, Response.json({ ok: true, speakerMap: clean }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
