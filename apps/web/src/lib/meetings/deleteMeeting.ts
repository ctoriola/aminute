import "server-only";

import { COLLECTIONS } from "@aminute/shared";
import { adminDb } from "@/lib/firebase/admin";
import { deletePrefix } from "@/lib/storage/b2";

/** Deletes the audio from storage first, then every Firestore document of the meeting (P4.13). */
export async function deleteMeeting(uid: string, meetingId: string): Promise<void> {
  await deletePrefix(`${uid}/${meetingId}/`);
  const db = adminDb();
  const items = await db.collection(COLLECTIONS.actionItems).where("userId", "==", uid).where("meetingId", "==", meetingId).get();
  const batch = db.batch();
  items.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(db.collection(COLLECTIONS.transcripts).doc(meetingId));
  batch.delete(db.collection(COLLECTIONS.meetingOutputs).doc(meetingId));
  await batch.commit();
  // Removes the meeting and its audioFiles subcollection.
  await db.recursiveDelete(db.collection(COLLECTIONS.meetings).doc(meetingId));
}
