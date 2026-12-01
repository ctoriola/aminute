import { COLLECTIONS, type MergedUtterance, type MinutesOutput } from "@aminute/shared";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { buildMinutesDocx, docxFileName } from "@/lib/export/docx";
import { adminDb, fromFirestore } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";

export const OPTIONS = preflight;

/** The whole meeting record as a Word document (attachment). Works from a plain link with the session cookie. */
export async function GET(req: Request, ctx: RouteContext<"/api/meetings/[id]/docx">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { meeting: raw } = await ownMeeting(user.uid, id);
    const meeting = fromFirestore<Record<string, unknown>>(raw);
    if (meeting.status !== "ready") throw new HttpError(409, "not_ready");

    const db = adminDb();
    const [outputSnap, transcriptSnap, itemsSnap, profileSnap] = await Promise.all([
      db.collection(COLLECTIONS.meetingOutputs).doc(id).get(),
      db.collection(COLLECTIONS.transcripts).doc(id).get(),
      db.collection(COLLECTIONS.actionItems).where("userId", "==", user.uid).where("meetingId", "==", id).get(),
      db.collection(COLLECTIONS.profiles).doc(user.uid).get(),
    ]);
    const outputDoc = outputSnap.data() ?? {};
    const output = (outputDoc.editedOutput ?? outputDoc.output) as MinutesOutput | undefined;
    if (!output) throw new HttpError(409, "not_ready");
    const items = itemsSnap.docs
      .map((d) => fromFirestore<Record<string, unknown>>(d.data()))
      .sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());

    const title = String(meeting.title || output.title || "Untitled meeting");
    const date = (meeting.startedAt as Date | null) ?? (meeting.createdAt as Date);
    const buffer = await buildMinutesDocx({
      title,
      date,
      durationSeconds: (meeting.durationSeconds as number | null) ?? null,
      mode: meeting.mode as "online" | "in_person" | "upload",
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
    });

    const fileName = docxFileName(title, date);
    const ascii = fileName.replace(/[^\x20-\x7e]/g, "_");
    return withCors(
      req,
      new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
          "Cache-Control": "private, no-store",
        },
      }),
    );
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
