import "server-only";

import { createHash } from "node:crypto";
import { adminDb } from "@/lib/firebase/admin";
import { allowedOrigins } from "@/lib/http/cors";
import { appUrl } from "@/lib/http/secrets";
import { setBucketCorsNative } from "@/lib/storage/b2";

/** Origins that upload straight to the bucket: the dashboard and the extension. */
export function uploadOrigins(): string[] {
  return [...new Set([appUrl(), ...allowedOrigins()])].sort();
}

/**
 * Sets the bucket's CORS rule once per set of origins and B2 key (remembered in Firestore `system/storageCors`).
 * Never throws. Returns "ok" or a short code (for example "missing_writeBuckets") the upload page can explain.
 */
export async function ensureBucketCors(): Promise<string> {
  const origins = uploadOrigins();
  const keyHash = createHash("sha256").update(process.env.B2_KEY_ID?.trim() ?? "").digest("hex").slice(0, 12);
  const id = `${origins.join(",")}|${keyHash}`;
  const ref = adminDb().collection("system").doc("storageCors");
  const snap = await ref.get();
  if (snap.exists && snap.get("id") === id) {
    const result = snap.get("result") as string;
    const triedAt = (snap.get("triedAt")?.toMillis?.() as number | undefined) ?? 0;
    if (result === "ok" || Date.now() - triedAt < 60_000) return result;
  }
  const result = await setBucketCorsNative(origins);
  await ref.set({ id, origins: origins.join(","), result, triedAt: new Date() });
  console.log(JSON.stringify({ step: "storage_cors", code: result }));
  return result;
}
