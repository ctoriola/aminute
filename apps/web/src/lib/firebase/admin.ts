import "server-only";

import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

/**
 * Server-only Firebase Admin. Bypasses Firestore rules (the equivalent of the
 * spec's Supabase service role). Never import this from a client component.
 */
function adminApp(): App {
  if (getApps().length) return getApp();
  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const usingEmulators = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST);
  if (usingEmulators) return initializeApp({ projectId });
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("firebase_admin_not_configured");
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

let firestoreConfigured = false;

export function adminAuth() {
  return getAuth(adminApp());
}

export function adminDb() {
  const db = getFirestore(adminApp());
  if (!firestoreConfigured) {
    db.settings({ ignoreUndefinedProperties: true });
    firestoreConfigured = true;
  }
  return db;
}

/** Recursively converts Firestore Timestamps to Dates so docs match the shared zod schemas. */
export function fromFirestore<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toDate() as T;
  if (Array.isArray(value)) return value.map((v) => fromFirestore(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, fromFirestore(v)]),
    ) as T;
  }
  return value as T;
}

/** Adds updatedAt to every update (replaces the spec's updated_at trigger, P1.5). */
export function withUpdatedAt<T extends Record<string, unknown>>(data: T, now = new Date()) {
  return { ...data, updatedAt: now };
}
