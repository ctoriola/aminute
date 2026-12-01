import { COLLECTIONS } from "@aminute/shared";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";

export const OPTIONS = preflight;

/** Returns the signed-in user (cookie session or Bearer ID token). */
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    const profile = (await adminDb().collection(COLLECTIONS.profiles).doc(user.uid).get()).data() ?? {};
    return withCors(
      req,
      Response.json({
        uid: user.uid,
        email: user.email,
        fullName: profile.fullName ?? null,
        consentAck: Boolean(profile.consentAckAt),
        freeModeNoticeAck: Boolean(profile.freeModeNoticeAckAt),
      }),
    );
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
