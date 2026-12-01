import { COLLECTIONS, type ActionItemDoc } from "@aminute/shared";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse, parseBody } from "@/lib/http/errors";
import { ActionItemFields } from "@/lib/meetings/actionItemBody";
import { ownMeeting } from "@/lib/meetings/own";

export const OPTIONS = preflight;

const Body = ActionItemFields.partial({ owner: true, dueDate: true, dueText: true, priority: true, status: true }).strict();

/** Adds an action point (P4.6). */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/action-items">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    await ownMeeting(user.uid, id);
    const b = await parseBody(req, Body);
    const doc: ActionItemDoc = {
      meetingId: id,
      userId: user.uid,
      task: b.task,
      owner: b.owner ?? "Unassigned",
      dueDate: b.dueDate ?? null,
      dueText: b.dueText ?? null,
      priority: b.priority ?? "medium",
      status: b.status ?? "open",
      quote: null,
      timestampLabel: null,
      createdAt: new Date(),
    };
    const ref = await adminDb().collection(COLLECTIONS.actionItems).add(doc);
    return withCors(req, Response.json({ id: ref.id }, { status: 201 }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
