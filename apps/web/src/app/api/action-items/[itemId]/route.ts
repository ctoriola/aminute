import { COLLECTIONS } from "@aminute/shared";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ID_PATTERN } from "@/lib/http/secrets";
import { ActionItemFields } from "@/lib/meetings/actionItemBody";

export const OPTIONS = preflight;

async function ownItem(uid: string, itemId: string) {
  if (!ID_PATTERN.test(itemId)) throw new HttpError(404, "not_found");
  const ref = adminDb().collection(COLLECTIONS.actionItems).doc(itemId);
  const snap = await ref.get();
  if (!snap.exists || snap.get("userId") !== uid) throw new HttpError(404, "not_found");
  return ref;
}

/** Edits an action point, including ticking it done (P4.6). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/action-items/[itemId]">) {
  try {
    const user = await getUserFromRequest(req);
    const { itemId } = await ctx.params;
    const ref = await ownItem(user.uid, itemId);
    const body = await parseBody(req, ActionItemFields.partial().strict());
    if (!Object.keys(body).length) throw new HttpError(400, "invalid_body");
    await ref.update(body);
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/action-items/[itemId]">) {
  try {
    const user = await getUserFromRequest(req);
    const { itemId } = await ctx.params;
    await (await ownItem(user.uid, itemId)).delete();
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
