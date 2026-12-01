import { COLLECTIONS } from "@aminute/shared";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

export const LOCK_TTL_MS = 280_000;

/**
 * Spec 7.8 step 1: claim the meeting's advance lock in a transaction.
 * Returns the lock expiry we hold, or null if another run holds it (or the meeting is gone).
 */
export async function claimLock(db: Firestore, meetingId: string, now: Date, ttlMs = LOCK_TTL_MS): Promise<Date | null> {
  const ref = db.collection(COLLECTIONS.meetings).doc(meetingId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const until = snap.get("advancingUntil") as Timestamp | null | undefined;
    if (until && until.toMillis() > now.getTime()) return null;
    const held = new Date(now.getTime() + ttlMs);
    tx.update(ref, { advancingUntil: held });
    return held;
  });
}

/** Releases the lock only if it is still the one we claimed. */
export async function releaseLock(db: Firestore, meetingId: string, held: Date): Promise<void> {
  const ref = db.collection(COLLECTIONS.meetings).doc(meetingId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const until = snap.get("advancingUntil") as Timestamp | null | undefined;
    if (snap.exists && until && until.toMillis() === held.getTime()) tx.update(ref, { advancingUntil: null });
  });
}
