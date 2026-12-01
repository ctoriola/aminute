import { COLLECTIONS, type MinutesOutput } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { sendMinutesEmail } from "@/lib/email/sendMinutesEmail";
import { adminDb, fromFirestore } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { appUrl } from "@/lib/http/secrets";
import { ownMeeting } from "@/lib/meetings/own";

export const OPTIONS = preflight;

const Body = z
  .object({
    to: z.array(z.string().trim().toLowerCase().email().max(254)).min(1).max(10),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

/** Emails the minutes to up to 10 people with an optional note (P4.12). */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/email">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { meeting } = await ownMeeting(user.uid, id);
    if (meeting.status !== "ready") throw new HttpError(409, "not_ready");
    const { to, note } = await parseBody(req, Body);
    const db = adminDb();
    const outputDoc = (await db.collection(COLLECTIONS.meetingOutputs).doc(id).get()).data() ?? {};
    const output = (outputDoc.editedOutput ?? outputDoc.output) as MinutesOutput | undefined;
    if (!output) throw new HttpError(409, "not_ready");
    const items = (
      await db.collection(COLLECTIONS.actionItems).where("userId", "==", user.uid).where("meetingId", "==", id).get()
    ).docs
      .map((d) => fromFirestore<Record<string, unknown>>(d.data()))
      .sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
    const m = fromFirestore<Record<string, unknown>>(meeting);
    await sendMinutesEmail({
      to: [...new Set(to)],
      title: String(m.title || output.title || "Untitled meeting"),
      date: (m.startedAt as Date | null) ?? (m.createdAt as Date),
      output,
      actionItems: items.map((i) => ({
        task: String(i.task),
        owner: String(i.owner),
        dueDate: (i.dueDate as string | null) ?? null,
        dueText: (i.dueText as string | null) ?? null,
        priority: String(i.priority),
      })),
      meetingUrl: `${appUrl()}/meetings/${id}`,
      mode: m.pipelineMode === "pro" ? "pro" : "free",
      note: note ? `Note from ${user.email ?? "the sender"}: ${note}` : null,
    });
    return withCors(req, Response.json({ ok: true, sent: to.length }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
