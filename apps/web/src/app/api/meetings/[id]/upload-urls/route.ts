import { AUDIO_TYPES, AudioTrackSchema, audioObjectKey, extFromContentType } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";
import { ownMeeting } from "@/lib/meetings/own";
import { ensureBucketCors } from "@/lib/meetings/storageCors";
import { signedPutUrl } from "@/lib/storage/b2";

const Body = z.object({
  files: z
    .array(z.object({ track: AudioTrackSchema, segment: z.number().int().min(0).max(999), contentType: z.string().max(100) }))
    .min(1)
    .max(24),
});

export const OPTIONS = preflight;

/** Presigned PUT URLs (15 minutes) for a meeting that is still uploading. */
export async function POST(req: Request, ctx: RouteContext<"/api/meetings/[id]/upload-urls">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const { meeting } = await ownMeeting(user.uid, id);
    if (meeting.status !== "uploading") throw new HttpError(409, "not_uploading");
    const { files } = await parseBody(req, Body);
    const cors = await ensureBucketCors();
    const urls = await Promise.all(
      files.map(async (f) => {
        const ext = extFromContentType(f.contentType);
        if (!ext) throw new HttpError(400, "unsupported_audio_type");
        const key = audioObjectKey(user.uid, id, f.track, f.segment, ext);
        const contentType = AUDIO_TYPES[ext];
        return { track: f.track, segment: f.segment, key, contentType, url: await signedPutUrl(key, contentType) };
      }),
    );
    return withCors(req, Response.json({ files: urls, storageCors: cors }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
