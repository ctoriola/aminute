import { COLLECTIONS, MeetingModeSchema, PipelineModeSchema, PlatformSchema, type MeetingDoc } from "@aminute/shared";
import { z } from "zod";
import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { proAvailable } from "@/lib/config/pipeline";
import { adminDb } from "@/lib/firebase/admin";
import { preflight, withCors } from "@/lib/http/cors";
import { HttpError, errorResponse, parseBody } from "@/lib/http/errors";

const Body = z
  .object({
    mode: MeetingModeSchema,
    pipelineMode: PipelineModeSchema.default("free"),
    title: z.string().trim().max(200).nullable().optional(),
    platform: PlatformSchema.nullable().optional(),
    sourceHost: z.string().trim().max(253).regex(/^[a-z0-9.-]+$/i).nullable().optional(),
    startedAt: z.coerce.date().optional(),
    endedAt: z.coerce.date().nullable().optional(),
    durationSeconds: z.number().int().nonnegative().max(6 * 3600).nullable().optional(),
  })
  .strict();

export const OPTIONS = preflight;

/** Creates a meeting in status "uploading" (dashboard upload and extension, P3.14 / P7.1). */
export async function POST(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    const body = await parseBody(req, Body);
    if (body.pipelineMode === "pro" && !proAvailable()) throw new HttpError(400, "pro_unavailable");
    const now = new Date();
    const meeting: MeetingDoc = {
      userId: user.uid,
      title: body.title?.trim() || null,
      mode: body.mode,
      pipelineMode: body.pipelineMode,
      platform: body.platform ?? null,
      sourceHost: body.sourceHost ?? null,
      status: "uploading",
      error: null,
      startedAt: body.startedAt ?? now,
      endedAt: body.endedAt ?? null,
      durationSeconds: body.durationSeconds ?? null,
      summaryProvider: null,
      advancingUntil: null,
      lastProgressAt: now,
      createdAt: now,
      updatedAt: now,
    };
    const ref = await adminDb().collection(COLLECTIONS.meetings).add(meeting);
    return withCors(req, Response.json({ id: ref.id }, { status: 201 }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
