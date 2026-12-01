/**
 * Firestore data model (replaces the spec's Postgres tables, Section 5).
 * See docs/DECISIONS.md. Timestamps are JS Dates here; each side converts
 * Firestore Timestamps to Dates when reading.
 */
import { z } from "zod";
import { MinutesOutputSchema } from "./schemas";

export const COLLECTIONS = {
  profiles: "profiles",
  meetings: "meetings",
  /** Subcollection of meetings/{meetingId}. */
  audioFiles: "audioFiles",
  transcripts: "transcripts",
  meetingOutputs: "meetingOutputs",
  actionItems: "actionItems",
  /** Server only. Never readable by clients. */
  authCodes: "authCodes",
} as const;

export const MeetingModeSchema = z.enum(["online", "in_person", "upload"]);
export const MeetingStatusSchema = z.enum([
  "recording",
  "uploading",
  "uploaded",
  "transcribing",
  "summarizing",
  "ready",
  "failed",
]);
export const PipelineModeSchema = z.enum(["free", "pro"]);
export const AudioTrackSchema = z.enum(["single", "mic", "tab"]);
export const PlatformSchema = z.enum([
  "google_meet",
  "zoom",
  "teams",
  "webex",
  "other",
]);
export const AudioFileStatusSchema = z.enum([
  "uploaded",
  "transcribing",
  "transcribed",
  "failed",
]);
export const TranscriptionProviderNameSchema = z.enum([
  "groq",
  "gemini",
  "assemblyai",
]);
export const SummaryProviderNameSchema = z.enum(["gemini", "claude", "groq"]);
export const AudioRetentionDaysSchema = z.union([
  z.literal(3),
  z.literal(7),
  z.literal(30),
]);

export type MeetingMode = z.infer<typeof MeetingModeSchema>;
export type MeetingStatus = z.infer<typeof MeetingStatusSchema>;
export type PipelineMode = z.infer<typeof PipelineModeSchema>;
export type AudioTrack = z.infer<typeof AudioTrackSchema>;
export type Platform = z.infer<typeof PlatformSchema>;
export type AudioFileStatus = z.infer<typeof AudioFileStatusSchema>;

const timestamp = z.date();

/** profiles/{uid} */
export const ProfileDocSchema = z.object({
  email: z.string().email(),
  fullName: z.string().nullable(),
  organisationName: z.string().nullable(),
  emailSummaries: z.boolean(),
  audioRetentionDays: AudioRetentionDaysSchema,
  customVocabulary: z.array(z.string()),
  outgoingWebhookUrl: z.string().url().nullable(),
  outgoingWebhookSecret: z.string().nullable(),
  consentAckAt: timestamp.nullable(),
  freeModeNoticeAckAt: timestamp.nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type ProfileDoc = z.infer<typeof ProfileDocSchema>;

/** Defaults for a new profile (spec Section 5). */
export function newProfile(email: string, now: Date): ProfileDoc {
  return {
    email,
    fullName: null,
    organisationName: null,
    emailSummaries: true,
    audioRetentionDays: 7,
    customVocabulary: [],
    outgoingWebhookUrl: null,
    outgoingWebhookSecret: null,
    consentAckAt: null,
    freeModeNoticeAckAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** meetings/{meetingId} */
export const MeetingDocSchema = z.object({
  userId: z.string().min(1),
  title: z.string().nullable(),
  mode: MeetingModeSchema,
  pipelineMode: PipelineModeSchema,
  platform: PlatformSchema.nullable(),
  /** Host name only, never a full URL. */
  sourceHost: z.string().nullable(),
  status: MeetingStatusSchema,
  /** "<step>:<code>" when failed. */
  error: z.string().nullable(),
  startedAt: timestamp.nullable(),
  endedAt: timestamp.nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  summaryProvider: SummaryProviderNameSchema.nullable(),
  /** Lock held by a running advance(). */
  advancingUntil: timestamp.nullable(),
  lastProgressAt: timestamp.nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type MeetingDoc = z.infer<typeof MeetingDocSchema>;

/** Times are relative to the audio file. */
export const UtteranceSchema = z.object({
  speaker: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  text: z.string(),
  /** Whisper only: kept so the merge step can drop silent segments. */
  noSpeechProb: z.number().optional(),
});
export type Utterance = z.infer<typeof UtteranceSchema>;

/** Document ID for an audio file: enforces one file per (meeting, track, segment). */
export function audioFileId(track: AudioTrack, segment: number): string {
  return `${track}-${segment}`;
}

/** Object key in the recordings bucket. */
export function audioObjectKey(
  userId: string,
  meetingId: string,
  track: AudioTrack,
  segment: number,
  ext = "webm",
): string {
  return `${userId}/${meetingId}/${track}-${segment}.${ext}`;
}

/** meetings/{meetingId}/audioFiles/{track}-{segment} */
export const AudioFileDocSchema = z.object({
  meetingId: z.string().min(1),
  userId: z.string().min(1),
  track: AudioTrackSchema,
  /** 0, 1, 2... each up to 30 minutes, a self-contained file. */
  segment: z.number().int().nonnegative(),
  /** B2 object key: {userId}/{meetingId}/{track}-{segment}.{ext} */
  path: z.string().min(1),
  mimeType: z.string(),
  /** Start of the segment on the meeting timeline. */
  offsetMs: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative().nullable(),
  sizeBytes: z.number().int().nonnegative().nullable(),
  status: AudioFileStatusSchema,
  provider: TranscriptionProviderNameSchema.nullable(),
  /** Async providers only. */
  providerJobId: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  nextAttemptAt: timestamp.nullable(),
  utterances: z.array(UtteranceSchema).nullable(),
  error: z.string().nullable(),
  deletedAt: timestamp.nullable(),
  createdAt: timestamp,
});
export type AudioFileDoc = z.infer<typeof AudioFileDocSchema>;

/** A merged utterance on the meeting timeline. */
export const MergedUtteranceSchema = UtteranceSchema.extend({
  track: AudioTrackSchema,
});
export type MergedUtterance = z.infer<typeof MergedUtteranceSchema>;

/** transcripts/{meetingId} */
export const TranscriptDocSchema = z.object({
  userId: z.string().min(1),
  text: z.string(),
  utterances: z.array(MergedUtteranceSchema),
  /** e.g. { "Remote A": "Tunde", "Me": "Charles" } */
  speakerMap: z.record(z.string(), z.string()),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type TranscriptDoc = z.infer<typeof TranscriptDocSchema>;

/** actionItems/{id} */
export const ActionItemDocSchema = z.object({
  meetingId: z.string().min(1),
  userId: z.string().min(1),
  task: z.string().min(1),
  owner: z.string(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  dueText: z.string().nullable(),
  priority: z.enum(["high", "medium", "low"]),
  status: z.enum(["open", "done"]),
  quote: z.string().nullable(),
  timestampLabel: z.string().nullable(),
  createdAt: timestamp,
});
export type ActionItemDoc = z.infer<typeof ActionItemDocSchema>;

/**
 * Server only: a pending 6-digit sign-in code.
 * authCodes/{sha256(lower-cased email)}
 */
export const AuthCodeDocSchema = z.object({
  codeHash: z.string(),
  expiresAt: timestamp,
  attempts: z.number().int().nonnegative(),
  sentCount: z.number().int().nonnegative(),
  windowStartedAt: timestamp,
  createdAt: timestamp,
});
export type AuthCodeDoc = z.infer<typeof AuthCodeDocSchema>;

/** meetingOutputs/{meetingId} */
export const MeetingOutputDocSchema = z.object({
  userId: z.string().min(1),
  output: MinutesOutputSchema,
  /** User edits (P4.9); null until edited. */
  editedOutput: MinutesOutputSchema.nullable(),
  provider: SummaryProviderNameSchema,
  model: z.string(),
  promptVersion: z.string(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type MeetingOutputDoc = z.infer<typeof MeetingOutputDocSchema>;
