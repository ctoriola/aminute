import { randomBytes } from "node:crypto";
import { COLLECTIONS } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { adminDb, fromFirestore, withUpdatedAt } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";

const Body = z
  .object({
    fullName: z.string().trim().max(120).nullable(),
    organisationName: z.string().trim().max(160).nullable(),
    emailSummaries: z.boolean(),
    audioRetentionDays: z.union([z.literal(3), z.literal(7), z.literal(30)]),
    customVocabulary: z.array(z.string().trim().min(1).max(60)).max(100),
    outgoingWebhookUrl: z
      .string()
      .trim()
      .url()
      .max(2000)
      .refine((u) => u.startsWith("https://"), "https_only")
      .nullable(),
    consentAck: z.literal(true),
    freeModeNoticeAck: z.literal(true),
  })
  .partial()
  .strict();

export const OPTIONS = preflight;

/** Updates the caller's profile. A webhook secret is generated the first time a webhook URL is set. */
export async function PATCH(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    const body = await parseBody(req, Body);
    const ref = adminDb().collection(COLLECTIONS.profiles).doc(user.uid);
    const now = new Date();

    await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpError(404, "profile_not_found");
      const current = fromFirestore<{ outgoingWebhookSecret: string | null }>(snap.data());
      const { consentAck, freeModeNoticeAck, ...fields } = body;
      const update: Record<string, unknown> = { ...fields };
      if (fields.fullName === "") update.fullName = null;
      if (fields.organisationName === "") update.organisationName = null;
      if (fields.customVocabulary) update.customVocabulary = [...new Set(fields.customVocabulary)];
      if (fields.outgoingWebhookUrl && !current.outgoingWebhookSecret) {
        update.outgoingWebhookSecret = randomBytes(32).toString("hex");
      }
      if (consentAck) update.consentAckAt = now;
      if (freeModeNoticeAck) update.freeModeNoticeAckAt = now;
      tx.update(ref, withUpdatedAt(update, now));
    });
    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
