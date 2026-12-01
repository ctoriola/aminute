import "server-only";

import { COLLECTIONS, type MergedUtterance, type MinutesOutput } from "@aminute/shared";
import type { MinutesDocInput } from "@/lib/export/docx";
import { adminDb, fromFirestore } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http/errors";
import { ownMeeting } from "./own";

/** Everything an export needs (Word, PDF), using the edited minutes when present. */
export async function loadExportData(uid: string, meetingId: string): Promise<MinutesDocInput> {
  const { meeting: raw } = await ownMeeting(uid, meetingId);
  const meeting = fromFirestore<Record<string, unknown>>(raw);
  if (meeting.status !== "ready") throw new HttpError(409, "not_ready");
  const db = adminDb();
  const [outputSnap, transcriptSnap, itemsSnap, profileSnap] = await Promise.all([
    db.collection(COLLECTIONS.meetingOutputs).doc(meetingId).get(),
    db.collection(COLLECTIONS.transcripts).doc(meetingId).get(),
    db.collection(COLLECTIONS.actionItems).where("userId", "==", uid).where("meetingId", "==", meetingId).get(),
    db.collection(COLLECTIONS.profiles).doc(uid).get(),
  ]);
  const outputDoc = outputSnap.data() ?? {};
  const output = (outputDoc.editedOutput ?? outputDoc.output) as MinutesOutput | undefined;
  if (!output) throw new HttpError(409, "not_ready");
  const items = itemsSnap.docs
    .map((d) => fromFirestore<Record<string, unknown>>(d.data()))
    .sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  return {
    title: String(meeting.title || output.title || "Untitled meeting"),
    date: (meeting.startedAt as Date | null) ?? (meeting.createdAt as Date),
    durationSeconds: (meeting.durationSeconds as number | null) ?? null,
    mode: meeting.mode as MinutesDocInput["mode"],
    platform: (meeting.platform as string | null) ?? null,
    pipelineMode: meeting.pipelineMode === "pro" ? "pro" : "free",
    organisation: (profileSnap.get("organisationName") as string | null) ?? null,
    output,
    actionItems: items.map((i) => ({
      task: String(i.task),
      owner: String(i.owner),
      dueDate: (i.dueDate as string | null) ?? null,
      dueText: (i.dueText as string | null) ?? null,
      priority: String(i.priority),
      status: String(i.status),
      quote: (i.quote as string | null) ?? null,
    })),
    transcript: (transcriptSnap.get("utterances") as MergedUtterance[] | undefined) ?? [],
    speakerMap: (transcriptSnap.get("speakerMap") as Record<string, string> | undefined) ?? {},
  };
}

/** Content-Disposition for a download with a UTF-8 file name. */
export function attachment(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
