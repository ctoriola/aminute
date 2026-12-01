import "server-only";

import { COLLECTIONS } from "@aminute/shared";
import { adminDb, fromFirestore } from "@/lib/firebase/admin";
import { appUrl } from "@/lib/http/secrets";
import { sendMinutesEmail } from "@/lib/email/sendMinutesEmail";
import { sendOutgoingWebhook } from "@/lib/webhooks/outgoing";

type Log = (e: Record<string, unknown>) => void;

/** Runs when a meeting becomes ready: minutes email (P3.13) and outgoing webhook (P3.16). Never throws. */
export async function onMeetingReady(meetingId: string, log: Log = (e) => console.log(JSON.stringify(e))): Promise<void> {
  const db = adminDb();
  const meetingSnap = await db.collection(COLLECTIONS.meetings).doc(meetingId).get();
  const meeting = fromFirestore<Record<string, unknown>>(meetingSnap.data());
  if (!meeting) return;
  const profile = fromFirestore<Record<string, unknown>>(
    (await db.collection(COLLECTIONS.profiles).doc(String(meeting.userId)).get()).data() ?? {},
  );

  const outputDoc = fromFirestore<Record<string, unknown>>(
    (await db.collection(COLLECTIONS.meetingOutputs).doc(meetingId).get()).data() ?? {},
  );
  const output = (outputDoc.editedOutput ?? outputDoc.output) as import("@aminute/shared").MinutesOutput | undefined;
  const itemSnaps = await db
    .collection(COLLECTIONS.actionItems)
    .where("userId", "==", meeting.userId)
    .where("meetingId", "==", meetingId)
    .get();
  const items = itemSnaps.docs.map((d): Record<string, unknown> => ({ id: d.id, ...fromFirestore<Record<string, unknown>>(d.data()) }));

  if (output && profile.emailSummaries !== false && typeof profile.email === "string") {
    try {
      await sendMinutesEmail({
        to: [profile.email],
        title: String(meeting.title || output.title || "Untitled meeting"),
        date: (meeting.startedAt as Date) ?? (meeting.createdAt as Date) ?? new Date(),
        output,
        actionItems: items.map((i) => ({
          task: String(i.task),
          owner: String(i.owner),
          dueDate: (i.dueDate as string | null) ?? null,
          dueText: (i.dueText as string | null) ?? null,
          priority: String(i.priority),
        })),
        meetingUrl: `${appUrl()}/meetings/${meetingId}`,
        mode: meeting.pipelineMode === "pro" ? "pro" : "free",
      });
      log({ meetingId, step: "email", code: "sent" });
    } catch (err) {
      log({ meetingId, step: "email", code: (err as { code?: string }).code ?? "email_failed" });
    }
  }

  const url = profile.outgoingWebhookUrl as string | null;
  const secret = profile.outgoingWebhookSecret as string | null;
  if (url && secret) {
    try {
      await sendOutgoingWebhook(url, secret, {
        event: "meeting.ready",
        sent_at: new Date().toISOString(),
        meeting: {
          id: meetingId,
          title: meeting.title,
          mode: meeting.mode,
          pipeline_mode: meeting.pipelineMode,
          platform: meeting.platform,
          started_at: meeting.startedAt,
          duration_seconds: meeting.durationSeconds,
          url: `${appUrl()}/meetings/${meetingId}`,
        },
        output: output ?? null,
        action_items: items.map((i) => ({
          id: i.id, task: i.task, owner: i.owner, due_date: i.dueDate, due_text: i.dueText, priority: i.priority, status: i.status, quote: i.quote,
        })),
      });
      log({ meetingId, step: "webhook", code: "sent" });
    } catch (err) {
      log({ meetingId, step: "webhook", code: (err as Error).message.slice(0, 40) });
    }
  }
}
