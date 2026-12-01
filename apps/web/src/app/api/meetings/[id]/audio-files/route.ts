import {
  AUDIO_TYPES,
  AudioTrackSchema,
  COLLECTIONS,
  MAX_UPLOAD_BYTES,
  audioFileId,
  audioObjectKey,
  extFromContentType,
  type AudioFileDoc,
} from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";
import { deleteObject, objectSize } from "@/lib/storage/b2";

const Body = z.object({
  track: AudioTrackSchema,
  segment: z.number().int().min(0).max(999),
  offsetMs: z.number().int().min(0).max(6 * 3600 * 1000),
  durationMs: z.number().int().min(0).max(6 * 3600 * 1000).nullable().optional(),
  contentType: z.string().max(100),
});

export const OPTIONS = preflight;

/** Records an uploaded file after checking it exists in storage (idempotent per track and segment). */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/audio-files">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { ref, meeting } = await ownMeeting(user.uid, id);
    if (meeting.status !== "uploading") throw new HttpError(409, "not_uploading");
    const body = await parseBody(req, Body);
    const ext = extFromContentType(body.contentType);
    if (!ext) throw new HttpError(400, "unsupported_audio_type");
    const key = audioObjectKey(user.uid, id, body.track, body.segment, ext);
    const size = await objectSize(key);
    if (size === null) throw new HttpError(409, "object_missing");
    if (size > MAX_UPLOAD_BYTES) {
      await deleteObject(key);
      throw new HttpError(413, "file_too_large");
    }
    const doc: AudioFileDoc = {
      meetingId: id,
      userId: user.uid,
      track: body.track,
      segment: body.segment,
      path: key,
      mimeType: AUDIO_TYPES[ext],
      offsetMs: body.offsetMs,
      durationMs: body.durationMs ?? null,
      sizeBytes: size,
      status: "uploaded",
      provider: null,
      providerJobId: null,
      attempts: 0,
      nextAttemptAt: null,
      utterances: null,
      error: null,
      deletedAt: null,
      createdAt: new Date(),
    };
    await ref.collection(COLLECTIONS.audioFiles).doc(audioFileId(body.track, body.segment)).set(doc);
    return withCors(req, Response.json({ ok: true, sizeBytes: size }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
