import { randomBytes } from "node:crypto";
import { COLLECTIONS } from "@aminute/shared";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb, withUpdatedAt } from "@/lib/firebase/admin";
import { errorResponse } from "@/lib/http/errors";

/** Generates a new outgoing webhook signing secret. */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    await adminDb()
      .collection(COLLECTIONS.profiles)
      .doc(user.uid)
      .update(withUpdatedAt({ outgoingWebhookSecret: randomBytes(32).toString("hex") }));
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
