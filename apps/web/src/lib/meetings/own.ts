import "server-only";

import { COLLECTIONS, type MeetingDoc } from "@aminute/shared";
import { adminDb } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http/errors";
import { ID_PATTERN } from "@/lib/http/secrets";

/** Loads a meeting the caller owns; 404 otherwise (never reveals other users' meetings). */
export async function ownMeeting(uid: string, meetingId: string) {
  if (!ID_PATTERN.test(meetingId)) throw new HttpError(404, "not_found");
  const ref = adminDb().collection(COLLECTIONS.meetings).doc(meetingId);
  const snap = await ref.get();
  const data = snap.data() as MeetingDoc | undefined;
  if (!data || data.userId !== uid) throw new HttpError(404, "not_found");
  return { ref, meeting: data };
}

export const IN_PROGRESS = ["uploaded", "transcribing", "summarizing"] as const;

/** sync runs advance() when nothing has moved for this long. */
export const STALE_AFTER_MS = 2 * 60_000;
