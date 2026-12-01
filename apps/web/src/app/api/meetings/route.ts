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

/** The caller's latest meetings (the extension popup shows 5, P5.7). Sorted here, so no composite index is needed. */
export async function GET(req: Request) {
  try {
    const user = await getUserFromRequest(req);
    const limit = Math.min(20, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 5));
    const snap = await adminDb().collection(COLLECTIONS.meetings).where("userId", "==", user.uid).get();
    const meetings = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as MeetingDoc) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, limit)
      .map((m) => ({ id: m.id, title: m.title, status: m.status, mode: m.mode, createdAt: new Date(toMillis(m.createdAt)).toISOString() }));
    return withCors(req, Response.json({ meetings }));
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}

function toMillis(v: unknown): number {
  const t = v as { toMillis?: () => number } | Date | null;
  if (!t) return 0;
  return t instanceof Date ? t.getTime() : (t.toMillis?.() ?? 0);
}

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
