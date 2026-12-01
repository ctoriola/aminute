import "server-only";

import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { COLLECTIONS, newProfile } from "@aminute/shared";
import { adminAuth, adminDb, fromFirestore } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http/errors";
import { sendSignInCode } from "@/lib/email/sendSignInCode";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS_PER_HOUR = 5;
export const MIN_SECONDS_BETWEEN_SENDS = 30;

type AuthCode = {
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  sentCount: number;
  windowStartedAt: Date;
  createdAt: Date;
};

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Document ID for an email; the address itself is never used as an ID. */
export function emailKey(email: string): string {
  return createHash("sha256").update(normaliseEmail(email)).digest("hex");
}

function secret(): string {
  const s = process.env.AUTH_CODE_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.FIRESTORE_EMULATOR_HOST) return "emulator-only-auth-code-secret-0000000000";
  throw new HttpError(503, "auth_not_configured");
}

export function hashCode(email: string, code: string): string {
  return createHmac("sha256", secret()).update(`${normaliseEmail(email)}:${code}`).digest("hex");
}

/** Creates a code, stores its hash and emails it. Rate-limited per email. */
export async function requestSignInCode(rawEmail: string, now = new Date()): Promise<void> {
  const email = normaliseEmail(rawEmail);
  const key = emailKey(email);
  const ref = adminDb().collection(COLLECTIONS.authCodes).doc(key);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");

  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const prev = snap.exists ? fromFirestore<AuthCode>(snap.data()) : null;
    const windowOpen = prev && now.getTime() - prev.windowStartedAt.getTime() < 60 * 60 * 1000;
    if (prev && now.getTime() - prev.createdAt.getTime() < MIN_SECONDS_BETWEEN_SENDS * 1000) {
      throw new HttpError(429, "code_sent_recently", MIN_SECONDS_BETWEEN_SENDS);
    }
    if (prev && windowOpen && prev.sentCount >= MAX_SENDS_PER_HOUR) {
      throw new HttpError(429, "too_many_codes", 60 * 60);
    }
    const next: AuthCode = {
      codeHash: hashCode(email, code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      attempts: 0,
      sentCount: windowOpen && prev ? prev.sentCount + 1 : 1,
      windowStartedAt: windowOpen && prev ? prev.windowStartedAt : now,
      createdAt: now,
    };
    tx.set(ref, next);
  });

  await sendSignInCode(email, code, key);
}

/** Checks a code. On success deletes it, ensures the user and profile exist and returns a custom token. */
export async function verifySignInCode(rawEmail: string, code: string, now = new Date()): Promise<string> {
  const email = normaliseEmail(rawEmail);
  const ref = adminDb().collection(COLLECTIONS.authCodes).doc(emailKey(email));

  const ok = await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "invalid" as const;
    const doc = fromFirestore<AuthCode>(snap.data());
    if (doc.expiresAt.getTime() < now.getTime()) {
      tx.delete(ref);
      return "expired" as const;
    }
    if (doc.attempts >= MAX_ATTEMPTS) return "locked" as const;
    const a = Buffer.from(doc.codeHash, "hex");
    const b = Buffer.from(hashCode(email, code), "hex");
    if (a.length === b.length && timingSafeEqual(a, b)) {
      tx.delete(ref);
      return "ok" as const;
    }
    tx.update(ref, { attempts: doc.attempts + 1 });
    return "invalid" as const;
  });

  if (ok === "locked") throw new HttpError(429, "too_many_attempts");
  if (ok === "expired") throw new HttpError(400, "code_expired");
  if (ok !== "ok") throw new HttpError(400, "invalid_code");

  const uid = await ensureUser(email);
  await ensureProfile(uid, email, now);
  return adminAuth().createCustomToken(uid);
}

async function ensureUser(email: string): Promise<string> {
  try {
    const user = await adminAuth().getUserByEmail(email);
    if (!user.emailVerified) await adminAuth().updateUser(user.uid, { emailVerified: true });
    return user.uid;
  } catch (err) {
    if ((err as { code?: string }).code !== "auth/user-not-found") throw err;
    const user = await adminAuth().createUser({ email, emailVerified: true });
    return user.uid;
  }
}

/** Creates profiles/{uid} on first sign-in (replaces the spec's handle_new_user trigger, P1.4). */
export async function ensureProfile(uid: string, email: string, now = new Date()): Promise<void> {
  const ref = adminDb().collection(COLLECTIONS.profiles).doc(uid);
  try {
    await ref.create(newProfile(email, now));
  } catch (err) {
    // ALREADY_EXISTS (gRPC code 6) means the profile is there already.
    if ((err as { code?: number }).code !== 6) throw err;
  }
}
