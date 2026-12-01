import {
  COLLECTIONS,
  PROMPT_VERSION,
  type AudioFileDoc,
  type MeetingDoc,
  type MergedUtterance,
  type ProfileDoc,
} from "@aminute/shared";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { buildSummaryUserMessage, SUMMARY_SYSTEM_PROMPT } from "@/lib/ai/prompt";
import { estimateTokens, type SummaryProvider } from "@/lib/ai/types";
import { routeTranscription, summaryFallbackFor, summaryProviderFor, type ProviderName } from "@/lib/transcription/router";
import type { TranscribeResult, TranscriptionProvider } from "@/lib/transcription/types";
import { ProviderError, isTransient, safeDetail } from "./errors";
import { formatTranscript } from "./formatTranscript";
import { claimLock, releaseLock } from "./lock";
import { mergeTracks } from "./merge";

export const MAX_FILE_ATTEMPTS = 3;
/** Runs in a row that found the summary provider busy before the meeting fails. */
export const MAX_SUMMARY_BUSY_RUNS = 5;
/** In-run waits before retrying a busy summary provider. */
export const SUMMARY_RETRY_DELAYS_MS = [10_000, 25_000];
export const PARALLEL_FILES = 3;
/** Don't start a new batch of files when less than this is left of the budget. */
export const BATCH_RESERVE_MS = 90_000;
/** Don't start the summary when less than this is left. */
export const SUMMARY_RESERVE_MS = 60_000;
/** A file claimed for transcription is re-claimable after this if its run died. */
const CLAIM_LEASE_MS = 5 * 60_000;
/** Async (webhook) jobs: how long before sync may look again. */
const ASYNC_LEASE_MS = 2 * 60 * 60_000;

export type AdvanceDeps = {
  db: Firestore;
  now: () => Date;
  /** Spec: 240 seconds. */
  budgetMs: number;
  transcribers: Partial<Record<ProviderName, TranscriptionProvider>>;
  summarisers: Partial<Record<"gemini" | "claude" | "groq", SummaryProvider>>;
  signedGetUrl: (key: string) => Promise<string>;
  /** Starts a fresh advance run (POST /api/internal/advance/{id}). Called after the lock is released. */
  continueLater: (meetingId: string) => Promise<void>;
  /** Email and outgoing webhook; failures are logged, never fail the meeting. */
  onReady?: (meetingId: string) => Promise<void>;
  webhookUrl?: string;
  log?: (entry: Record<string, unknown>) => void;
  /** Waits between in-run retries (tests pass a fake). */
  sleep?: (ms: number) => Promise<void>;
};

export type AdvanceOutcome =
  | "locked"
  | "not_found"
  | "nothing_to_do"
  | "waiting"
  | "continued"
  | "ready"
  | "failed";

type FileRow = AudioFileDoc & { id: string };

function toDate(v: unknown): Date | null {
  return v instanceof Timestamp ? v.toDate() : v instanceof Date ? v : null;
}

function fileFromSnap(id: string, data: Record<string, unknown>): FileRow {
  return {
    ...(data as unknown as AudioFileDoc),
    id,
    nextAttemptAt: toDate(data.nextAttemptAt),
    createdAt: toDate(data.createdAt) ?? new Date(0),
    deletedAt: toDate(data.deletedAt),
  };
}

/** Spec 7.8: the resumable pipeline. Safe to call any number of times. */
export async function advance(meetingId: string, deps: AdvanceDeps): Promise<AdvanceOutcome> {
  const started = deps.now().getTime();
  const log = deps.log ?? ((e) => console.log(JSON.stringify(e)));
  const held = await claimLock(deps.db, meetingId, deps.now());
  if (!held) return "locked";

  let outcome: AdvanceOutcome;
  try {
    outcome = await run(meetingId, deps, started, log);
  } catch (err) {
    log({ meetingId, step: "advance", code: (err as Error).name === "ProviderError" ? (err as ProviderError).code : "internal_error" });
    outcome = "waiting";
  } finally {
    await releaseLock(deps.db, meetingId, held).catch(() => {});
  }

  if (outcome === "continued") {
    await deps.continueLater(meetingId).catch(() => log({ meetingId, step: "continue", code: "continue_failed" }));
  }
  return outcome;
}

async function run(
  meetingId: string,
  deps: AdvanceDeps,
  started: number,
  log: (e: Record<string, unknown>) => void,
): Promise<AdvanceOutcome> {
  const { db } = deps;
  const elapsed = () => deps.now().getTime() - started;
  const meetingRef = db.collection(COLLECTIONS.meetings).doc(meetingId);
  const snap = await meetingRef.get();
  if (!snap.exists) return "not_found";
  const meeting = snap.data() as MeetingDoc;
  const touch = (extra: Record<string, unknown> = {}) =>
    meetingRef.update({ ...extra, lastProgressAt: deps.now(), updatedAt: deps.now() });
  const fail = async (error: string) => {
    await touch({ status: "failed", error });
    log({ meetingId, step: "advance", code: error });
    return "failed" as const;
  };

  let status = meeting.status;
  if (status === "recording" || status === "uploading" || status === "ready" || status === "failed") return "nothing_to_do";

  const profileSnap = await db.collection(COLLECTIONS.profiles).doc(meeting.userId).get();
  const profile = (profileSnap.data() ?? {}) as Partial<ProfileDoc>;

  if (status === "uploaded") {
    await touch({ status: "transcribing", error: null });
    status = "transcribing";
  }

  if (status === "transcribing") {
    const result = await transcribeFiles(meetingId, meeting, profile, deps, elapsed, log);
    if (result.state === "failed") return fail(`transcribing:${result.error}`);
    if (result.state === "waiting") return "waiting";
    if (result.state === "more") return "continued";
    const merged = await mergeAndSave(meetingId, meeting, deps);
    if (!merged.length) return fail("transcribing:no_speech");
    await touch({ status: "summarizing" });
    status = "summarizing";
  }

  if (status === "summarizing") {
    if (elapsed() > deps.budgetMs - SUMMARY_RESERVE_MS) return "continued";
    return summarise(meetingId, meeting, profile, deps, touch, fail, log, () => deps.budgetMs - elapsed());
  }
  return "nothing_to_do";
}

type TranscribeState = { state: "all_done" | "waiting" | "more" } | { state: "failed"; error: string };

async function transcribeFiles(
  meetingId: string,
  meeting: MeetingDoc,
  profile: Partial<ProfileDoc>,
  deps: AdvanceDeps,
  elapsed: () => number,
  log: (e: Record<string, unknown>) => void,
): Promise<TranscribeState> {
  const filesRef = deps.db.collection(COLLECTIONS.meetings).doc(meetingId).collection(COLLECTIONS.audioFiles);
  for (;;) {
    const files = (await filesRef.get()).docs.map((d) => fileFromSnap(d.id, d.data())).filter((f) => !f.deletedAt);
    if (!files.length) return { state: "failed", error: "no_audio" };
    const failed = files.find((f) => f.status === "failed");
    if (failed) return { state: "failed", error: failed.error ?? "provider_error" };
    if (files.every((f) => f.status === "transcribed")) return { state: "all_done" };

    const now = deps.now().getTime();
    const eligible = files.filter((f) => {
      const due = !f.nextAttemptAt || f.nextAttemptAt.getTime() <= now;
      if (f.status === "uploaded") return due;
      // A claimed file whose run died (no async job) can be claimed again once its lease ends.
      return f.status === "transcribing" && !f.providerJobId && due;
    });
    if (!eligible.length) return { state: "waiting" };
    if (elapsed() > deps.budgetMs - BATCH_RESERVE_MS) return { state: "more" };

    const batch = eligible.slice(0, PARALLEL_FILES);
    const results = await Promise.all(
      batch.map((f) => transcribeOne(filesRef.doc(f.id), f, meeting, profile, deps, log, meetingId)),
    );
    await deps.db.collection(COLLECTIONS.meetings).doc(meetingId).update({ lastProgressAt: deps.now() });
    if (results.includes("rate_limited")) return { state: "waiting" };
  }
}

type FileOutcome = "done" | "pending" | "retry" | "rate_limited" | "failed" | "skipped";

async function transcribeOne(
  ref: FirebaseFirestore.DocumentReference,
  file: FileRow,
  meeting: MeetingDoc,
  profile: Partial<ProfileDoc>,
  deps: AdvanceDeps,
  log: (e: Record<string, unknown>) => void,
  meetingId: string,
): Promise<FileOutcome> {
  const t0 = deps.now().getTime();
  // Claim the file (status transcribing, attempts + 1) unless another run got it first.
  const attempts = await deps.db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const cur = fileFromSnap(s.id, s.data() ?? {});
    const due = !cur.nextAttemptAt || cur.nextAttemptAt.getTime() <= deps.now().getTime();
    const claimable = due && (cur.status === "uploaded" || (cur.status === "transcribing" && !cur.providerJobId));
    if (!claimable) return null;
    tx.update(ref, {
      status: "transcribing",
      attempts: cur.attempts + 1,
      nextAttemptAt: new Date(deps.now().getTime() + CLAIM_LEASE_MS),
    });
    return cur.attempts + 1;
  });
  if (attempts === null) return "skipped";

  const route = routeTranscription(meeting.pipelineMode, file.track);
  const opts = {
    track: file.track,
    language: "en" as const,
    vocabulary: profile.customVocabulary ?? [],
    webhookUrl: deps.webhookUrl,
  };
  const call = async (name: ProviderName): Promise<TranscribeResult> => {
    const provider = deps.transcribers[name];
    if (!provider) throw new ProviderError("provider_error", undefined, "provider_unavailable");
    const signedUrl = await deps.signedGetUrl(file.path);
    return provider.transcribe(
      { signedUrl, mimeType: file.mimeType, durationMs: file.durationMs ?? undefined },
      opts,
    );
  };

  let used: ProviderName = route.provider;
  let result: TranscribeResult;
  try {
    try {
      result = await call(route.provider);
    } catch (err) {
      const fb = route.fallback;
      if (!fb || (file.sizeBytes ?? Number.POSITIVE_INFINITY) > fb.maxBytes) throw err;
      log({ meetingId, fileId: file.id, provider: route.provider, step: "transcribe", code: (err as ProviderError).code ?? "error", detail: describe(err), fallback: fb.provider });
      used = fb.provider;
      result = await call(fb.provider);
    }
  } catch (err) {
    const pe = err instanceof ProviderError ? err : new ProviderError("provider_error", undefined, describe(err));
    const ms = deps.now().getTime() - t0;
    log({ meetingId, fileId: file.id, provider: used, step: "transcribe", code: pe.code, detail: pe.detail, ms });
    if (isTransient(pe)) {
      // Rate limits and "busy" answers don't count as failed attempts; wait and let sync or the next run continue.
      await ref.update({
        status: "uploaded",
        attempts: attempts - 1,
        nextAttemptAt: new Date(deps.now().getTime() + (pe.retryAfterMs ?? 60_000)),
        error: pe.code,
      });
      return "rate_limited";
    }
    if (pe.code === "too_large" || attempts >= MAX_FILE_ATTEMPTS) {
      await ref.update({ status: "failed", error: pe.code, provider: used, nextAttemptAt: null });
      return "failed";
    }
    await ref.update({
      status: "uploaded",
      error: pe.code,
      nextAttemptAt: new Date(deps.now().getTime() + 30_000 * attempts),
    });
    return "retry";
  }

  const ms = deps.now().getTime() - t0;
  if (result.kind === "pending") {
    await ref.update({
      providerJobId: result.jobId,
      provider: used,
      nextAttemptAt: new Date(deps.now().getTime() + ASYNC_LEASE_MS),
      error: null,
    });
    log({ meetingId, fileId: file.id, provider: used, step: "transcribe", code: "pending", ms });
    return "pending";
  }
  await ref.update({
    status: "transcribed",
    provider: used,
    utterances: result.utterances,
    nextAttemptAt: null,
    error: null,
  });
  log({ meetingId, fileId: file.id, provider: used, step: "transcribe", code: "done", ms });
  return "done";
}

async function mergeAndSave(meetingId: string, meeting: MeetingDoc, deps: AdvanceDeps): Promise<MergedUtterance[]> {
  const meetingRef = deps.db.collection(COLLECTIONS.meetings).doc(meetingId);
  const files = (await meetingRef.collection(COLLECTIONS.audioFiles).get()).docs
    .map((d) => fileFromSnap(d.id, d.data()))
    .filter((f) => !f.deletedAt && f.status === "transcribed");
  const merged = mergeTracks(
    files.map((f) => ({
      track: f.track,
      segment: f.segment,
      offsetMs: f.offsetMs,
      provider: (f.provider ?? "groq") as ProviderName,
      utterances: f.utterances ?? [],
    })),
  );
  const ref = deps.db.collection(COLLECTIONS.transcripts).doc(meetingId);
  const existing = await ref.get();
  const speakerMap = (existing.get("speakerMap") as Record<string, string> | undefined) ?? {};
  const now = deps.now();
  await ref.set({
    userId: meeting.userId,
    text: formatTranscript(merged, speakerMap),
    utterances: merged,
    speakerMap,
    createdAt: existing.exists ? existing.get("createdAt") : now,
    updatedAt: now,
  });
  return merged;
}

async function summarise(
  meetingId: string,
  meeting: MeetingDoc,
  profile: Partial<ProfileDoc>,
  deps: AdvanceDeps,
  touch: (extra?: Record<string, unknown>) => Promise<unknown>,
  fail: (error: string) => Promise<"failed">,
  log: (e: Record<string, unknown>) => void,
  remainingMs: () => number,
): Promise<AdvanceOutcome> {
  const { db } = deps;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const providerName = summaryProviderFor(meeting.pipelineMode);
  const provider = deps.summarisers[providerName];
  if (!provider) return fail("summarizing:provider_unavailable");

  const transcript = await db.collection(COLLECTIONS.transcripts).doc(meetingId).get();
  const utterances = (transcript.get("utterances") as MergedUtterance[] | undefined) ?? [];
  const speakerMap = (transcript.get("speakerMap") as Record<string, string> | undefined) ?? {};
  const date = toDate(meeting.startedAt) ?? toDate(meeting.createdAt) ?? deps.now();

  const input = {
    system: SUMMARY_SYSTEM_PROMPT,
    user: buildSummaryUserMessage({
      title: meeting.title,
      date,
      mode: meeting.mode,
      platform: meeting.platform,
      recordedBy: profile.fullName ?? null,
      organisation: profile.organisationName ?? null,
      speakerMap,
      transcript: formatTranscript(utterances, speakerMap),
    }),
  };

  const fallbackName = summaryFallbackFor(meeting.pipelineMode);
  const promptTokens = estimateTokens(input.system + input.user);
  const fallbackFits = (p?: SummaryProvider) => !!p && (!p.maxInputTokens || promptTokens <= p.maxInputTokens);
  // Too long for the fallback (Groq's free limit): skip it, so retries stay with Gemini.
  const fallback = fallbackName && fallbackFits(deps.summarisers[fallbackName]) ? deps.summarisers[fallbackName] : undefined;
  if (fallbackName && deps.summarisers[fallbackName] && !fallback) {
    log({ meetingId, provider: fallbackName, step: "summarise", code: "skipped_too_long", tokens: promptTokens });
  }
  const asProviderError = (err: unknown) =>
    err instanceof ProviderError ? err : new ProviderError("provider_error", undefined, describe(err));

  /** Primary, then (Free mode) Groq straight away. Throws the error that decides what happens next. */
  const writeMinutes = async () => {
    let t0 = deps.now().getTime();
    try {
      const r = await provider.summarise(input);
      log({ meetingId, provider: providerName, step: "summarise", code: "done", ms: deps.now().getTime() - t0 });
      return { ...r, provider: providerName as SummaryProvider["name"] };
    } catch (err) {
      const primaryErr = asProviderError(err);
      log({ meetingId, provider: providerName, step: "summarise", code: primaryErr.code, detail: primaryErr.detail, ms: deps.now().getTime() - t0, fallback: fallback ? fallbackName : undefined });
      if (!fallback || !fallbackName) throw primaryErr;
      t0 = deps.now().getTime();
      try {
        const r = await fallback.summarise(input);
        log({ meetingId, provider: fallbackName, step: "summarise", code: "done", ms: deps.now().getTime() - t0 });
        return { ...r, provider: fallbackName as SummaryProvider["name"] };
      } catch (err2) {
        const fbErr = asProviderError(err2);
        log({ meetingId, provider: fallbackName, step: "summarise", code: fbErr.code, detail: fbErr.detail, ms: deps.now().getTime() - t0 });
        // If either was only busy or rate-limited, it's worth waiting and trying again.
        if (isTransient(primaryErr)) throw primaryErr;
        if (isTransient(fbErr)) throw fbErr;
        throw primaryErr;
      }
    }
  };

  let result: Awaited<ReturnType<typeof writeMinutes>> | null = null;
  for (let attempt = 0; !result; attempt++) {
    try {
      result = await writeMinutes();
    } catch (err) {
      const pe = asProviderError(err);
      if (!isTransient(pe)) return fail(`summarizing:${pe.code}`);
      const delay = SUMMARY_RETRY_DELAYS_MS[attempt];
      // Busy or rate-limited: wait and retry in this run while time allows (another call may take up to a minute).
      if (delay !== undefined && remainingMs() > delay + SUMMARY_RESERVE_MS) {
        await sleep(delay);
        continue;
      }
      const busyRuns = ((meeting as MeetingDoc & { summaryBusyRuns?: number }).summaryBusyRuns ?? 0) + 1;
      if (busyRuns >= MAX_SUMMARY_BUSY_RUNS) return fail("summarizing:provider_busy");
      // Stay in "summarizing"; sync (or the next run) tries again after a pause.
      await touch({ error: `summarizing:${pe.code}`, summaryBusyRuns: busyRuns });
      return "waiting";
    }
  }

  const now = deps.now();
  const outputRef = db.collection(COLLECTIONS.meetingOutputs).doc(meetingId);
  const prevOutput = await outputRef.get();
  const batch = db.batch();
  batch.set(outputRef, {
    userId: meeting.userId,
    output: result.output,
    editedOutput: null,
    provider: result.provider,
    model: result.model,
    promptVersion: PROMPT_VERSION,
    inputTokens: result.inputTokens ?? null,
    outputTokens: result.outputTokens ?? null,
    createdAt: prevOutput.exists ? prevOutput.get("createdAt") : now,
    updatedAt: now,
  });
  const oldItems = await db
    .collection(COLLECTIONS.actionItems)
    .where("userId", "==", meeting.userId)
    .where("meetingId", "==", meetingId)
    .get();
  oldItems.docs.forEach((d) => batch.delete(d.ref));
  for (const item of result.output.action_items) {
    batch.set(db.collection(COLLECTIONS.actionItems).doc(), {
      meetingId,
      userId: meeting.userId,
      task: item.task,
      owner: item.owner || "Unassigned",
      dueDate: item.due_date && /^\d{4}-\d{2}-\d{2}$/.test(item.due_date) ? item.due_date : null,
      dueText: item.due_text,
      priority: item.priority,
      status: "open",
      quote: item.quote,
      timestampLabel: item.timestamp,
      createdAt: now,
    });
  }
  batch.update(db.collection(COLLECTIONS.meetings).doc(meetingId), {
    status: "ready",
    error: null,
    summaryBusyRuns: 0,
    summaryProvider: result.provider,
    title: meeting.title?.trim() ? meeting.title : result.output.title,
    lastProgressAt: now,
    updatedAt: now,
  });
  await batch.commit();

  if (deps.onReady) {
    await deps.onReady(meetingId).catch(() => log({ meetingId, step: "on_ready", code: "notify_failed" }));
  }
  return "ready";
}

/** Log-safe description of any error. */
function describe(err: unknown): string {
  if (err instanceof ProviderError) return err.detail ?? err.code;
  const e = err as { name?: string; code?: string; message?: string };
  return `${e.name ?? "error"}${e.code ? `(${e.code})` : ""}: ${safeDetail(e.message)}`;
}
