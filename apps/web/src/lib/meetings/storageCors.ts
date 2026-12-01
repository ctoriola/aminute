import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { allowedOrigins } from "@/lib/http/cors";
import { appUrl } from "@/lib/http/secrets";
import { putBucketCors } from "@/lib/storage/b2";

/** Origins that upload straight to the bucket: the dashboard and the extension. */
export function uploadOrigins(): string[] {
  return [...new Set([appUrl(), ...allowedOrigins()])].sort();
}

/**
 * Sets the bucket's CORS rules once per set of origins (remembered in Firestore `system/storageCors`).
 * Never throws: a failure is logged and recorded, and the browser upload will show a CORS error.
 */
export async function ensureBucketCors(): Promise<void> {
  const origins = uploadOrigins();
  const ref = adminDb().collection("system").doc("storageCors");
  const snap = await ref.get();
  const key = origins.join(",");
  if (snap.exists && snap.get("origins") === key && snap.get("result") === "ok") return;
  const lastTry = snap.get("triedAt")?.toMillis?.() ?? 0;
  if (snap.exists && snap.get("origins") === key && Date.now() - lastTry < 10 * 60_000) return;
  const result = await putBucketCors(origins);
  await ref.set({ origins: key, result, triedAt: new Date() });
  console.log(JSON.stringify({ step: "storage_cors", code: result }));
}
